import { Link, useViewTransitionState } from 'react-router';
import { money } from '../lib/format.js';
import { useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';
import ProductArt from './ProductArt.jsx';

/** One class for each category, which decides the colour behind the drawing. */
export const tone = (category) => `tone-${category.split(' ')[0].toLowerCase()}`;

export function StockNote({ available }) {
  if (available === 0) return <span className="stock out">Sold out</span>;
  if (available <= 5) return <span className="stock low">Only {available} left</span>;
  return null;
}

export default function ProductCard({ product, wide }) {
  const { add } = useShop();
  const to = `/product/${product.id}`;
  // Only the card that was clicked gets the shared name, so its picture moves to the product page.
  const opening = useViewTransitionState(to);

  return (
    <article className={`product ${tone(product.category)} ${wide ? 'wide' : ''}`}>
      <Link to={to} viewTransition className="product-link">
        <span className="picture">
          <ProductArt id={product.id} style={opening ? { viewTransitionName: 'product-art' } : undefined} />
          <StockNote available={product.available} />
        </span>
        <span className="product-name">{product.name}</span>
      </Link>
      <div className="product-buy">
        <b>{money(product.price)}</b>
        <button type="button" className="icon-button solid" disabled={product.available === 0}
          aria-label={`Add ${product.name} to cart`} onClick={() => add(product)}>
          <Icon name="plus" size={20} />
        </button>
      </div>
    </article>
  );
}
