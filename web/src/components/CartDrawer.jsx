import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { money, plural } from '../lib/format.js';
import { useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';
import ProductArt from './ProductArt.jsx';
import { tone } from './ProductCard.jsx';
import QuantityPicker from './QuantityPicker.jsx';

export default function CartDrawer() {
  const { lines, count, total, setQuantity, cartOpen, setCartOpen } = useShop();
  const dialog = useRef(null);
  const navigate = useNavigate();

  // A real <dialog> keeps the keyboard inside it, closes on Escape and blocks the page behind it.
  useEffect(() => {
    if (cartOpen) dialog.current.showModal();
    else dialog.current.close();
  }, [cartOpen]);

  return (
    <dialog ref={dialog} className="drawer" aria-label="Cart" onClose={() => setCartOpen(false)}
      onClick={(event) => event.target === dialog.current && setCartOpen(false)}>
      <div className="drawer-body">
        <header>
          <h2>Cart</h2>
          <button type="button" className="icon-button" aria-label="Close cart" onClick={() => setCartOpen(false)}>
            <Icon name="close" />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="empty">
            <ProductArt id="nothing" />
            <p>Your cart is empty.</p>
            <button type="button" className="button" onClick={() => { setCartOpen(false); navigate('/'); }}>Look around</button>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {lines.map(({ product, quantity }) => (
                <li key={product.id}>
                  <span className={`thumb ${tone(product.category)}`}><ProductArt id={product.id} /></span>
                  <div>
                    <strong>{product.name}</strong>
                    <span>{money(product.price * quantity)}</span>
                    {quantity > product.available && <em className="warn">Only {product.available} in stock</em>}
                    <QuantityPicker value={quantity} min={0} label={product.name}
                      onChange={(next) => setQuantity(product.id, next)} />
                  </div>
                </li>
              ))}
            </ul>
            <footer>
              <p><span>{plural(count, 'item')}</span><b>{money(total)}</b></p>
              <button type="button" className="button large"
                onClick={() => { setCartOpen(false); navigate('/checkout'); }}>
                Check out
              </button>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
