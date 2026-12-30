import { Link } from 'react-router';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import ProductArt from '../components/ProductArt.jsx';
import SignInBox from '../components/SignInBox.jsx';
import Status from '../components/Status.jsx';
import { money, orderNumber, plural, when } from '../lib/format.js';
import { canShop, useAccount, useOrders } from '../lib/queries.js';

export default function Orders() {
  const { data: account, isPending: checkingAccount } = useAccount();
  const { data: orders, error, refetch } = useOrders(canShop(account));

  if (checkingAccount) return <Loading what="your orders" />;
  if (!canShop(account)) return <div className="page narrow"><SignInBox title="Sign in to see your orders" /></div>;
  if (error && !orders) return <ErrorNote error={error} onRetry={refetch} />;
  if (!orders) return <Loading what="your orders" />;
  if (orders.length === 0) return <Empty title="No orders yet" to="/" action="Go to the shop">Your orders will appear here.</Empty>;

  return (
    <div className="page">
      <h1>Your orders</h1>
      <ul className="order-list">
        {orders.map((order) => (
          <li key={order.id}>
            <Link to={`/orders/${order.id}`} className="panel" viewTransition>
              <span className="stack">
                {order.lines.slice(0, 3).map((line) => <span className="thumb" key={line.productId}><ProductArt id={line.productId} /></span>)}
              </span>
              <span className="order-main">
                <strong>{orderNumber(order.id)}</strong>
                <small>{when(order.createdAt)}, {plural(order.lines.reduce((sum, line) => sum + line.quantity, 0), 'item')}</small>
              </span>
              <Status status={order.status} />
              <b>{order.total > 0 ? money(order.total) : ''}</b>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
