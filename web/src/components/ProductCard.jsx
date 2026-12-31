import { Link, useViewTransitionState } from 'react-router';
import { money } from '../lib/format.js';
import { useRatings } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';
import ProductPicture from './ProductPicture.jsx';
import SaveButton from './SaveButton.jsx';
import Stars from './Stars.jsx';

/** Says something only when it matters: sold out or almost. */
export function StockNote({ available }) {
  if (available === 0) return <span className="stock out">Sold out</span>;
  if (available <= 5) return <span className="stock low">Only {available} left</span>;
  return null;
}

export default function ProductCard({ product }) {
  const { add } = useShop();
  const rating = useRatings()[product.id];
  const to = `/product/${product.id}`;
  // Only the card that was clicked gets the shared name, so its picture moves to the product page.
  const opening = useViewTransitionState(to);

  return (
    <article className="product">
      <div className="picture">
        <ProductPicture id={product.id} sizes="(max-width: 760px) 48vw, 330px"
          style={opening ? { viewTransitionName: 'product-picture' } : undefined} />
        <StockNote available={product.available} />
      </div>
      <Link to={to} viewTransition className="product-link">{product.name}</Link>
      <div className="product-foot">
        <b>{money(product.price)}</b>
        {rating && <span className="product-rating"><Stars value={rating.average} size={14} /> {rating.count}</span>}
      </div>
      <SaveButton product={product} className="product-save" />
      <button type="button" className="icon-button product-add" disabled={product.available === 0}
        aria-label={`Add ${product.name} to cart`} onClick={() => add(product)}>
        <Icon name="plus" size={20} />
      </button>
    </article>
  );
}

export function ProductRow({ title, products, children }) {
  if (products.length === 0) return null;
  return (
    <section className="product-row">
      <header><h2>{title}</h2>{children}</header>
      <div className="grid row">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    </section>
  );
}
