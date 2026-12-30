import OrderForm from './OrderForm.jsx';
import OrderList from './OrderList.jsx';
import { useLiveOrders } from './useLiveOrders.js';

export default function App() {
  const { orders, products, connected, loadError, reload } = useLiveOrders();

  return (
    <main>
      <header>
        <h1>Order processing</h1>
        <span className={connected ? 'live on' : 'live'}>{connected ? 'Live' : 'Connecting…'}</span>
      </header>
      {loadError && <p className="error" role="alert">{loadError}</p>}
      <div className="layout">
        <OrderForm products={products} onCreated={reload} />
        <OrderList orders={orders} products={products} />
      </div>
    </main>
  );
}
