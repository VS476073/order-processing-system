import { useCallback, useEffect, useState } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { ORDER_API, getOrders, getProducts } from './api.js';

/** Loads orders and stock, then keeps them up to date over SignalR. */
export function useLiveOrders() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [connected, setConnected] = useState(false);
  const [slowStart, setSlowStart] = useState(false);
  const [loadError, setLoadError] = useState('');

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
    let stopped = false;
    let retryTimer;
    const connection = new HubConnectionBuilder()
      .withUrl(`${ORDER_API}/hubs/orders`)
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Error)
      .build();

    // Automatic reconnect does not cover the first connection or a long outage,
    // so start() is tried again until it works.
    async function connect() {
      if (stopped) return;
      try {
        await connection.start();
        if (stopped) {
          await connection.stop();
          return;
        }
        setConnected(true);
        // Events sent while we were offline are lost, so load the current state again.
        reload();
      } catch {
        if (!stopped) retryTimer = setTimeout(connect, 3000);
      }
    }

    connection.on('orderUpdated', reload);
    connection.onreconnecting(() => setConnected(false));
    connection.onreconnected(() => {
      setConnected(true);
      reload();
    });
    connection.onclose(() => {
      setConnected(false);
      connect();
    });

    // Free hosting puts idle services to sleep, so explain a long first load.
    const slowTimer = setTimeout(() => setSlowStart(true), 4000);
    reload().finally(() => {
      clearTimeout(slowTimer);
      setSlowStart(false);
    });
    connect();

    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      clearTimeout(slowTimer);
      connection.stop();
    };
  }, [reload]);

  return { orders, products, connected, slowStart, loadError, reload };
}
