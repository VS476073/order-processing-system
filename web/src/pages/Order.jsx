import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Icon from '../components/Icons.jsx';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import ProductPicture from '../components/ProductPicture.jsx';
import SignInBox from '../components/SignInBox.jsx';
import Status, { STATUS } from '../components/Status.jsx';
import { api } from '../lib/api.js';
import { money, orderNumber, when } from '../lib/format.js';
import { DELIVERY } from '../lib/delivery.js';
import { useAccount, useAction, useOrder, useProducts } from '../lib/queries.js';
import { useCartDrawer, useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';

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
  useTitle(order && `Order ${orderNumber(order.id)}`);

  if (error?.status === 401 && !account) return <div className="page narrow"><SignInBox title="Sign in to see this order" /></div>;
  if (error && !order) {
    return error.status === 404
      ? <Empty icon="box" title="Order not found" to="/orders" action="Your orders">It may belong to another account.</Empty>
      : <ErrorNote error={error} onRetry={refetch} />;
  }
  if (!order) return <Loading what="your order" />;

  return (
    <div className="page">
      <Link to="/orders" className="back" viewTransition>All orders</Link>
      <div className="order-title">
        <h1>Order {orderNumber(order.id)}</h1>
        <Status status={order.status} />
        {order.events.some((event) => event.status === 'Paid') && (
          <Link to={`/orders/${order.id}/invoice`} className="button small outline" viewTransition><Icon name="file" size={18} />Invoice</Link>
        )}
      </div>
      <div className="split">
        <div>
          <NextStep order={order} />
          <section className="panel">
            <h2>Progress</h2>
            <Timeline order={order} />
          </section>
        </div>
        <Summary order={order} />
      </div>
    </div>
  );
}

// There is no payment provider. The card decides what the "bank" answers.
const CARDS = [
  { name: 'Test card', text: 'No real money is used', works: true },
  { name: 'Test card without money', text: 'The payment is declined, and you can try again', works: false },
];

function NextStep({ order }) {
  const [goodCard, setGoodCard] = useState(true);
  const pay = useAction((approve) => api(`/orders/${order.id}/pay`, { approve }), ['orders']);
  const cancel = useAction(() => api(`/orders/${order.id}/cancel`, {}), ['orders']);
  const busy = pay.isPending || cancel.isPending;
  const error = pay.error ?? cancel.error;

  if (order.status === 'Pending') {
    return (
      <section className="panel next">
        <h2>Checking the stock</h2>
        <div className="progress-line" />
        <p>We are putting your items aside. This usually takes a second or two.</p>
      </section>
    );
  }

  if (order.status === 'AwaitingPayment') {
    const deadline = new Date(new Date(order.createdAt).getTime() + 15 * 60_000);
    return (
      <section className="panel next">
        <h2>Your items are reserved</h2>
        <fieldset className="options cards">
          <legend className="sr-only">Pay with</legend>
          {CARDS.map(({ name, text, works }) => (
            <label key={name}>
              <input type="radio" name="card" checked={goodCard === works} onChange={() => setGoodCard(works)} />
              <span>{name}<small>{text}</small></span>
            </label>
          ))}
        </fieldset>
        <button type="button" className="button accent large" disabled={busy} onClick={() => pay.mutate(goodCard)}>
          {pay.isPending ? 'Paying…' : `Pay ${money(order.total)}`}
        </button>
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
        <h2>Thank you, we are packing your order</h2>
        <p>It arrives about {DELIVERY[order.delivery].minutes} minutes after payment. Until it ships, you can cancel it for a full refund.</p>
        {cancel.error && <p className="form-error" role="alert">{cancel.error.message}</p>}
        <button type="button" className="button outline" disabled={busy} onClick={() => cancel.mutate()}>Cancel order</button>
      </section>
    );
  }

  if (order.status === 'Shipped') {
    return (
      <section className="panel next">
        <h2>Your order is on its way</h2>
        <div className="progress-line" />
        <p>The courier needs a few minutes. This page updates by itself.</p>
      </section>
    );
  }

  if (order.status === 'Delivered') {
    return (
      <section className="panel next">
        <h2>Delivered. How is it?</h2>
        <p>Open a product to write a review. Only people who received it can.</p>
        <div className="buy-row">
          {order.lines.map((line) => (
            <Link key={line.productId} to={`/product/${line.productId}`} className="button outline" viewTransition>Review {(line.productName ?? line.productId).toLowerCase()}</Link>
          ))}
        </div>
      </section>
    );
  }

  return <Again order={order} />;
}

/** After a rejected or cancelled order nothing should be lost: the same items go back in the cart. */
function Again({ order }) {
  const { refill } = useShop();
  const cart = useCartDrawer();
  const rejected = order.status === 'Rejected';
  const reason = order.events.at(-1)?.note;

  return (
    <section className="panel next">
      <h2>{rejected ? 'We could not reserve your items' : 'This order is cancelled'}</h2>
      <p>
        {rejected
          ? `${reason}. You have not paid anything. Put the items back in the cart and we fill in what is in stock now.`
          : 'Nothing is left to pay. You can order the same items again.'}
      </p>
      <button type="button" className="button accent large"
        onClick={() => { refill(order.lines); cart.open(); }}>
        Put the items back in the cart
      </button>
    </section>
  );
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
  const { products } = useProducts();
  const nameOf = (line) => line.productName ?? products.find((product) => product.id === line.productId)?.name ?? line.productId;

  return (
    <aside className="panel summary">
      <h2>Items</h2>
      <ul>
        {order.lines.map((line) => (
          <li key={line.productId}>
            <span className="thumb"><ProductPicture id={line.productId} sizes="60px" /></span>
            <span>{nameOf(line)}<small>{line.quantity}{line.unitPrice > 0 && ` × ${money(line.unitPrice)}`}</small></span>
            <b>{line.unitPrice > 0 && money(line.unitPrice * line.quantity)}</b>
          </li>
        ))}
      </ul>
      {order.total > 0 && (
        <dl className="sums">
          <div><dt>{DELIVERY[order.delivery].label}</dt><dd>{order.deliveryFee ? money(order.deliveryFee) : 'Free'}</dd></div>
          <div className="sum"><dt>Total</dt><dd>{money(order.total)}</dd></div>
        </dl>
      )}
      <address>{[order.customerName, order.address, `${order.city} ${order.pinCode}`].filter((line) => line.trim()).map((line) => <span key={line}>{line}</span>)}</address>
    </aside>
  );
}
