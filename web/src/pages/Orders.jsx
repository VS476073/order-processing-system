import { Link } from 'react-router';
import Icon from '../components/Icons.jsx';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import ProductPicture from '../components/ProductPicture.jsx';
import SignInBox from '../components/SignInBox.jsx';
import Status from '../components/Status.jsx';
import { itemCount, money, orderNumber, when } from '../lib/format.js';
import { canShop, useAccount, useOrders } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';

export default function Orders() {
  useTitle('Your orders');
  const { data: account, isPending: checkingAccount } = useAccount();
  const { data: orders, error, refetch } = useOrders(canShop(account));

  if (checkingAccount) return <Loading what="your orders" />;
  if (account?.role === 'Viewer') {
    return <Empty icon="box" title="You are the demo admin" to="/admin/orders" action="See all orders">The demo admin has no orders of their own. The dashboard shows the orders of everyone.</Empty>;
  }
  if (!account) return <div className="page narrow"><SignInBox title="Sign in to see your orders" /></div>;
  if (error && !orders) return <ErrorNote error={error} onRetry={refetch} />;
  if (!orders) return <Loading what="your orders" />;
  if (orders.length === 0) return <Empty icon="box" title="No orders yet" to="/shop" action="Go to the shop">Your orders will appear here.</Empty>;

  return (
    <div className="page">
      <h1>Your orders</h1>
      <ul className="order-list panel">
        {orders.map((order) => (
          <li key={order.id}>
            <Link to={`/orders/${order.id}`} viewTransition>
              <span className="stack">
                {order.lines.slice(0, 3).map((line) => <span className="thumb" key={line.productId}><ProductPicture id={line.productId} sizes="60px" /></span>)}
              </span>
              <span className="order-main">
                <strong>{orderNumber(order.id)}</strong>
                <small>{when(order.createdAt)}, {itemCount(order)}</small>
              </span>
              <Status status={order.status} />
              <b>{order.total > 0 ? money(order.total) : ''}</b>
              <Icon name="arrow" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
