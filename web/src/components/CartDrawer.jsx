import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { FREE_FROM } from '../lib/delivery.js';
import { money, plural } from '../lib/format.js';
import { useCartDrawer, useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';
import ProductPicture from './ProductPicture.jsx';
import QuantityPicker from './QuantityPicker.jsx';

export default function CartDrawer() {
  const { lines, orderable, count, total, setQuantity } = useShop();
  const { isOpen, close, leaveTo } = useCartDrawer();
  const dialog = useRef(null);

  // A real <dialog> keeps the keyboard inside it, closes on Escape and blocks the page behind it.
  useEffect(() => {
    if (isOpen) dialog.current.showModal();
    else dialog.current.close();
  }, [isOpen]);

  return (
    <dialog ref={dialog} className="drawer" aria-label="Cart" onClose={() => isOpen && close()}
      onClick={(event) => event.target === dialog.current && close()}>
      <div className="drawer-body">
        <header>
          <h2>Your cart</h2>
          <button type="button" className="icon-button" aria-label="Close cart" onClick={close}><Icon name="close" /></button>
        </header>

        {lines.length === 0 ? (
          <div className="empty">
            <span className="empty-icon"><Icon name="cart" size={34} /></span>
            <p>Your cart is empty.</p>
            <button type="button" className="button" onClick={() => leaveTo('/shop')}>Go to the shop</button>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {lines.map(({ product, quantity, wanted }) => (
                <li key={product.id}>
                  <Link to={`/product/${product.id}`} replace className="thumb" aria-label={product.name}><ProductPicture id={product.id} sizes="84px" /></Link>
                  <div>
                    <strong>{product.name}</strong>
                    <b>{quantity > 0 ? money(product.price * quantity) : 'Sold out'}</b>
                    {quantity > 0 && <QuantityPicker product={product} value={quantity} onChange={(next) => setQuantity(product.id, next)} />}
                    <button type="button" className="link" onClick={() => setQuantity(product.id, 0)} aria-label={`Remove ${product.name}`}>Remove</button>
                    {quantity > 0 && quantity < wanted && <em className="warn">You wanted {wanted}, but only {quantity} can be ordered now.</em>}
                  </div>
                </li>
              ))}
            </ul>
            <footer>
              <FreeDelivery total={total} />
              <p><span>{plural(count, 'item')}</span><b>{money(total)}</b></p>
              <button type="button" className="button accent large" disabled={orderable.length === 0} onClick={() => leaveTo('/checkout')}>
                Check out
              </button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}

function FreeDelivery({ total }) {
  const missing = FREE_FROM - total;
  return (
    <div className="free-delivery">
      <p>{missing > 0 ? <>Add <b>{money(missing)}</b> more for free delivery</> : 'You have free standard delivery'}</p>
      <progress value={Math.min(total, FREE_FROM)} max={FREE_FROM} aria-label="Progress to free delivery" />
    </div>
  );
}
