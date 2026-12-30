import { useNavigate } from 'react-router';
import { Empty, ErrorNote } from '../components/Notices.jsx';
import ProductArt from '../components/ProductArt.jsx';
import { tone } from '../components/ProductCard.jsx';
import SignInBox from '../components/SignInBox.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { canShop, useAccount, useAction, useProducts } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';

export default function Checkout() {
  const { lines, total, clear } = useShop();
  const { isPending } = useProducts();
  const { data: account } = useAccount();
  const navigate = useNavigate();
  const placeOrder = useAction((order) => api('/orders', order), ['orders']);

  if (lines.length === 0 && !isPending && !placeOrder.isSuccess) {
    return <Empty title="Your cart is empty" to="/" action="Look around">Add something first, then check out.</Empty>;
  }

  function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    placeOrder.mutate(
      { ...details, items: lines.map(({ product, quantity }) => ({ productId: product.id, quantity })) },
      {
        onSuccess: (order) => {
          navigate(`/orders/${order.id}`, { viewTransition: true });
          clear();
        },
      });
  }

  return (
    <div className="page">
      <h1>Checkout</h1>
      <div className="split">
        {canShop(account) ? (
          <form className="panel" onSubmit={handleSubmit}>
            <h2>Where should it go?</h2>
            <p className="hint">Nothing is delivered, so please do not enter real details.</p>
            <label>Name<input name="customerName" autoComplete="off" maxLength={100} placeholder="Any name" required /></label>
            <label>City<input name="city" autoComplete="off" maxLength={60} placeholder="Any city" required /></label>
            {placeOrder.error && <ErrorNote error={placeOrder.error} />}
            <button className="button large" disabled={placeOrder.isPending || lines.length === 0}>
              {placeOrder.isPending ? 'Placing order…' : 'Place order'}
            </button>
            <p className="hint">We check the stock first. You pay on the next page.</p>
          </form>
        ) : (
          <SignInBox title={account ? 'The demo admin cannot order' : 'First, who is ordering?'} />
        )}

        <aside className="panel summary">
          <h2>Your order</h2>
          <ul>
            {lines.map(({ product, quantity }) => (
              <li key={product.id}>
                <span className={`thumb ${tone(product.category)}`}><ProductArt id={product.id} /></span>
                <span>{product.name}<small>{quantity} × {money(product.price)}</small></span>
                <b>{money(product.price * quantity)}</b>
              </li>
            ))}
          </ul>
          <p className="total"><span>Total</span><b>{money(total)}</b></p>
        </aside>
      </div>
    </div>
  );
}
