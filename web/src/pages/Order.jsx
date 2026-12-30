import { Link, useParams } from 'react-router';
import Icon from '../components/Icons.jsx';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import ProductArt from '../components/ProductArt.jsx';
import SignInBox from '../components/SignInBox.jsx';
import Status, { STATUS } from '../components/Status.jsx';
import { api } from '../lib/api.js';
import { money, orderNumber, when } from '../lib/format.js';
import { useAccount, useAction, useOrder, useProducts } from '../lib/queries.js';

const HAPPY_PATH = ['Pending', 'AwaitingPayment', 'Paid', 'Shipped', 'Delivered'];
const STEP_TEXT = {
  Pending: 'Order placed',
  AwaitingPayment: 'Stock reserved',
  Paid: 'Paid',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Rejected: 'Not available',
  Cancelled: 'Cancelled',
};

export default function Order() {
  const { id } = useParams();
  const { data: account } = useAccount();
  const { data: order, error, refetch } = useOrder(id);

  if (error?.status === 401 && !account) return <div className="page narrow"><SignInBox title="Sign in to see this order" /></div>;
  if (error && !order) {
    return error.status === 404
      ? <Empty title="Order not found" to="/orders" action="Your orders">It may belong to another account.</Empty>
      : <ErrorNote error={error} onRetry={refetch} />;
  }
  if (!order) return <Loading what="your order" />;

  return (
    <div className="page">
      <Link to="/orders" className="back" viewTransition>All orders</Link>
      <div className="order-title">
        <h1>Order {orderNumber(order.id)}</h1>
        <Status status={order.status} />
      </div>
      <div className="split">
        <div>
          <NextStep order={order} />
          <section className="panel">
            <h2>Progress</h2>
            <Timeline order={order} />
            <Link to={`/system/${order.id}`} className="system-link" viewTransition>
              <Icon name="flow" />See how this order moved between the services<Icon name="arrow" size={18} />
            </Link>
          </section>
        </div>
        <Summary order={order} />
      </div>
    </div>
  );
}

function NextStep({ order }) {
  const pay = useAction((approve) => api(`/orders/${order.id}/pay`, { approve }), ['orders']);
  const cancel = useAction(() => api(`/orders/${order.id}/cancel`, {}), ['orders']);
  const busy = pay.isPending || cancel.isPending;
  const error = pay.error ?? cancel.error;

  if (order.status === 'Pending') {
    return (
      <section className="panel next">
        <h2>Checking the stock</h2>
        <div className="progress-line" />
        <p>The Stock service is reserving your items. This usually takes a second or two.</p>
      </section>
    );
  }

  if (order.status === 'AwaitingPayment') {
    const deadline = new Date(new Date(order.createdAt).getTime() + 15 * 60_000);
    return (
      <section className="panel next">
        <h2>Your items are reserved. Pay {money(order.total)}</h2>
        <p>This is a demo, so there is no card and no real money. Choose what the bank answers.</p>
        <div className="buy-row">
          <button type="button" className="button large" disabled={busy} onClick={() => pay.mutate(true)}>Pay with demo money</button>
          <button type="button" className="button large outline" disabled={busy} onClick={() => pay.mutate(false)}>Try a declined payment</button>
        </div>
        {error && <p className="form-error" role="alert">{error.message}</p>}
        <p className="hint">
          Unpaid orders are cancelled at {deadline.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.{' '}
          <button type="button" className="link" disabled={busy} onClick={() => cancel.mutate()}>Cancel now</button>
        </p>
      </section>
    );
  }

  if (order.status === 'Paid') {
    return (
      <section className="panel next">
        <h2>Paid. The shop ships it next</h2>
        <p>You can still cancel until it is shipped. The items go back in stock and the demo payment is refunded.</p>
        {cancel.error && <p className="form-error" role="alert">{cancel.error.message}</p>}
        <button type="button" className="button outline" disabled={busy} onClick={() => cancel.mutate()}>Cancel order</button>
      </section>
    );
  }

  return null;
}

function Timeline({ order }) {
  const reached = new Set(order.events.map((event) => event.status));
  const ended = ['Rejected', 'Cancelled'].includes(order.status);
  const upcoming = ended ? [] : HAPPY_PATH.filter((status) => !reached.has(status));

  return (
    <ol className="timeline">
      {order.events.map((event, index) => {
        const retry = index > 0 && order.events[index - 1].status === event.status;
        const tone = retry ? 'bad' : STATUS[event.status].tone;
        return (
          <li key={index} className={`done ${tone}`}>
            <i><Icon name={tone === 'bad' || tone === 'off' ? 'close' : 'check'} size={14} /></i>
            <strong>{retry ? event.note : STEP_TEXT[event.status]}</strong>
            <span>{when(event.at)}{!retry && event.note ? `. ${event.note}` : ''}</span>
          </li>
        );
      })}
      {upcoming.map((status, index) => (
        <li key={status} className={index === 0 ? 'current' : ''}>
          <i /><strong>{STEP_TEXT[status]}</strong>
        </li>
      ))}
    </ol>
  );
}

function Summary({ order }) {
  const { data: products = [] } = useProducts();
  const nameOf = (line) => line.productName ?? products.find((product) => product.id === line.productId)?.name ?? line.productId;

  return (
    <aside className="panel summary">
      <h2>Items</h2>
      <ul>
        {order.lines.map((line) => (
          <li key={line.productId}>
            <span className="thumb"><ProductArt id={line.productId} /></span>
            <span>{nameOf(line)}<small>{line.quantity}{line.unitPrice > 0 && ` × ${money(line.unitPrice)}`}</small></span>
            <b>{line.unitPrice > 0 && money(line.unitPrice * line.quantity)}</b>
          </li>
        ))}
      </ul>
      {order.total > 0 && <p className="total"><span>Total</span><b>{money(order.total)}</b></p>}
      <p className="hint">For {order.customerName}{order.city && `, ${order.city}`}</p>
    </aside>
  );
}
