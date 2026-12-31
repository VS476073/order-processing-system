import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import Icon from '../components/Icons.jsx';
import { Empty, ErrorNote } from '../components/Notices.jsx';
import ProductPicture from '../components/ProductPicture.jsx';
import SignInBox from '../components/SignInBox.jsx';
import { api } from '../lib/api.js';
import { DELIVERY } from '../lib/delivery.js';
import { money } from '../lib/format.js';
import { canShop, useAccount, useAction } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';

export default function Checkout() {
  useTitle('Checkout');
  const { orderable, lines, total, clear } = useShop();
  const { data: account } = useAccount();
  const navigate = useNavigate();
  const [delivery, setDelivery] = useState('Standard');
  const placeOrder = useAction((order) => api('/orders', order), ['orders']);
  const fee = DELIVERY[delivery].fee(total);

  if (orderable.length === 0 && !placeOrder.isSuccess) {
    return <Empty icon="cart" title={lines.length > 0 ? 'Everything in your cart is sold out' : 'Your cart is empty'} to="/shop" action="Go to the shop">Add something first, then check out.</Empty>;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    placeOrder.mutate(
      { ...details, delivery, items: orderable.map(({ product, quantity }) => ({ productId: product.id, quantity })) },
      {
        onSuccess: (order) => {
          // "replace", so that back does not return to a checkout with an empty cart.
          navigate(`/orders/${order.id}`, { replace: true, viewTransition: true });
          clear();
        },
      });
  }

  return (
    <div className="page">
      <h1>Checkout</h1>
      {/* The only place that says so: here people would type real details. */}
      <p className="notice"><Icon name="info" />Deskmate is a portfolio project. Orders are simulated and no payment is taken, so please use an example address.</p>
      <div className="split">
        {canShop(account) ? (
          <form onSubmit={handleSubmit} className="checkout">
            <section className="panel">
              <h2>Delivery address</h2>
              <label>Name<input name="customerName" autoComplete="off" maxLength={100} required /></label>
              <label>Address<input name="address" autoComplete="off" maxLength={200} placeholder="House number and street" required /></label>
              <div className="two">
                <label>PIN code<input name="pinCode" autoComplete="off" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} title="6 digits, not starting with 0" placeholder="302001" required /></label>
                <label>City<input name="city" autoComplete="off" maxLength={60} required /></label>
              </div>
            </section>

            <fieldset className="panel options">
              <legend>Delivery</legend>
              {Object.entries(DELIVERY).map(([key, option]) => (
                <label key={key}>
                  <input type="radio" name="deliveryChoice" checked={delivery === key} onChange={() => setDelivery(key)} />
                  <span>{option.label}<small>About {option.minutes} minutes after payment</small></span>
                  <b>{option.fee(total) ? money(option.fee(total)) : 'Free'}</b>
                </label>
              ))}
            </fieldset>

            {placeOrder.error && <ErrorNote error={placeOrder.error} />}
            <button className="button accent large" disabled={placeOrder.isPending}>
              {placeOrder.isPending ? 'Placing order…' : `Place order for ${money(total + fee)}`}
            </button>
            <p className="hint">We reserve your items first. You pay on the next page, and you can still <Link to="/help">cancel</Link>.</p>
          </form>
        ) : (
          <SignInBox title="Who is ordering?" />
        )}

        <aside className="panel summary">
          <h2>Your order</h2>
          <ul>
            {orderable.map(({ product, quantity }) => (
              <li key={product.id}>
                <span className="thumb"><ProductPicture id={product.id} sizes="60px" /></span>
                <span>{product.name}<small>{quantity} × {money(product.price)}</small></span>
                <b>{money(product.price * quantity)}</b>
              </li>
            ))}
          </ul>
          <dl className="sums">
            <div><dt>Items</dt><dd>{money(total)}</dd></div>
            <div><dt>{DELIVERY[delivery].label}</dt><dd>{fee ? money(fee) : 'Free'}</dd></div>
            <div className="sum"><dt>Total</dt><dd>{money(total + fee)}</dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
