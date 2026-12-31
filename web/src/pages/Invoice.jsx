import { Link, useParams } from 'react-router';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import { DELIVERY } from '../lib/delivery.js';
import { day, money, orderNumber } from '../lib/format.js';
import { useOrder } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';

/** A page made for paper: print it, or save it as a PDF from the print window. */
export default function Invoice() {
  const { id } = useParams();
  const { data: order, error, refetch } = useOrder(id);
  useTitle(order && `Invoice ${orderNumber(order.id)}`);

  if (error && !order) return error.status === 404 || error.status === 401
    ? <Empty icon="file" title="Invoice not found" to="/orders" action="Your orders">It may belong to another account.</Empty>
    : <ErrorNote error={error} onRetry={refetch} />;
  if (!order) return <Loading what="the invoice" />;
  const paid = order.events.find((event) => event.status === 'Paid');
  if (!paid) return <Empty icon="file" title="No invoice yet" to={`/orders/${id}`} action="Back to the order">You get one when the order is paid.</Empty>;

  return (
    <div className="page reading">
      <div className="no-print buy-row">
        <Link to={`/orders/${id}`} className="button outline" viewTransition>Back to the order</Link>
        <button type="button" className="button" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article className="invoice panel">
        <header>
          <div><strong className="logo">Deskmate</strong><p>Demo invoice. Nothing was sold.</p></div>
          <h1>Invoice {orderNumber(order.id)}</h1>
        </header>
        <div className="two">
          <div><h2>For</h2><address>{[order.customerName, order.address, `${order.city} ${order.pinCode}`].map((line) => <span key={line}>{line}</span>)}</address></div>
          <div><h2>Paid on</h2><p>{day(paid.at)}, with demo money</p>{order.status === 'Cancelled' && <p><b>Cancelled and refunded</b></p>}</div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Item</th><th>Quantity</th><th>Price</th><th>Amount</th></tr></thead>
            <tbody>
              {order.lines.map((line) => (
                <tr key={line.productId}><td>{line.productName}</td><td>{line.quantity}</td><td>{money(line.unitPrice)}</td><td>{money(line.unitPrice * line.quantity)}</td></tr>
              ))}
              <tr><td>{DELIVERY[order.delivery].label}</td><td /><td /><td>{order.deliveryFee ? money(order.deliveryFee) : 'Free'}</td></tr>
            </tbody>
            <tfoot><tr><th>Total</th><td /><td /><td>{money(order.total)}</td></tr></tfoot>
          </table>
        </div>
      </article>
    </div>
  );
}
