import { useCallback, useEffect, useState } from 'react';
import { HttpTransportType, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { getOrders, getProducts } from './api.js';

/** Keeps one SignalR connection open and starts it again whenever it closes. Returns a stop function. */
function keepConnected(url, eventName, { onChange, onStatus }) {
  let stopped = false;
  let retryTimer;

  // Going straight to WebSockets uses one request instead of several. Several requests
  // could reach different copies of the service, and then the connection would fail.
  const connection = new HubConnectionBuilder()
    .withUrl(url, { skipNegotiation: true, transport: HttpTransportType.WebSockets })
    .configureLogging(LogLevel.None)
    .build();

  async function connect() {
    try {
      await connection.start();
      if (stopped) {
        await connection.stop();
        return;
      }
      onStatus(true);
      // Events sent while we were offline are lost, so load the current state again.
      onChange();
    } catch {
      if (!stopped) retryTimer = setTimeout(connect, 3000);
    }
  }

  connection.on(eventName, onChange);
  connection.onclose(() => {
    onStatus(false);
    if (!stopped) retryTimer = setTimeout(connect, 500);
  });
  connect();

  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    connection.stop();
  };
}

/** True while this browser tab is on screen. */
function usePageVisible() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

/** Loads orders and stock, then keeps them up to date over SignalR. */
export function useLiveOrders() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [ordersLive, setOrdersLive] = useState(false);
  const [stockLive, setStockLive] = useState(false);
  const [slowStart, setSlowStart] = useState(false);
  const [loadError, setLoadError] = useState('');
  const visible = usePageVisible();

  const reload = useCallback(async () => {
    try {
      const [latestOrders, latestProducts] = await Promise.all([getOrders(), getProducts()]);
      setOrders(latestOrders);
      setProducts(latestProducts);
      setLoadError('');
    } catch (error) {
      setLoadError(`Could not load the data. ${error.message}`);
    }
  }, []);

  useEffect(() => {
    // A hidden tab does not need live updates, so it does not keep the services busy.
    if (!visible) return undefined;

    // Free hosting puts idle services to sleep, so explain a long first load.
    const slowTimer = setTimeout(() => setSlowStart(true), 4000);
    reload().finally(() => {
      clearTimeout(slowTimer);
      setSlowStart(false);
    });
    const stopOrders = keepConnected('/hubs/orders', 'orderUpdated', { onChange: reload, onStatus: setOrdersLive });
    const stopStock = keepConnected('/hubs/stock', 'stockUpdated', { onChange: reload, onStatus: setStockLive });

    return () => {
      clearTimeout(slowTimer);
      stopOrders();
      stopStock();
    };
  }, [visible, reload]);

  // A live event can be missed, for example when a service restarts.
  // While an order is waiting, also check every 3 seconds.
  const waiting = orders.some((order) => order.status === 'Pending');
  useEffect(() => {
    if (!waiting || !visible) return undefined;
    const timer = setInterval(reload, 3000);
    return () => clearInterval(timer);
  }, [waiting, visible, reload]);

  return { orders, products, connected: ordersLive && stockLive, slowStart, loadError, reload };
}
