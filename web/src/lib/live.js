import { useEffect, useState } from 'react';
import { HttpTransportType, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';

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

/** Refreshes the cached data under the given keys whenever the hub sends its event. */
function useHub(url, eventName, keys, enabled) {
  const client = useQueryClient();
  const [connected, setConnected] = useState(false);
  // A hidden tab does not need live updates, so it does not keep the services busy.
  const active = usePageVisible() && enabled;

  useEffect(() => {
    if (!active) return undefined;
    return keepConnected(url, eventName, {
      onChange: () => keys.forEach((key) => client.invalidateQueries({ queryKey: [key] })),
      onStatus: setConnected,
    });
  }, [active, url, eventName, keys, client]);

  return connected;
}

const STOCK_KEYS = ['products'];
const ORDER_KEYS = ['orders', 'admin'];

/** Prices and stock are live for everybody, orders only after signing in. */
export function useLiveUpdates(accountRole, ordersUrl = '/hubs/orders') {
  const stock = useHub('/hubs/stock', 'stockUpdated', STOCK_KEYS, true);
  const orders = useHub(ordersUrl, 'orderUpdated', ORDER_KEYS, Boolean(accountRole));
  return stock && (orders || !accountRole);
}
