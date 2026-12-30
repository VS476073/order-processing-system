import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Empty, ErrorNote, Loading } from '../components/Notices.jsx';
import ProductArt from '../components/ProductArt.jsx';
import ProductCard, { StockNote, tone } from '../components/ProductCard.jsx';
import QuantityPicker from '../components/QuantityPicker.jsx';
import { money } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';

export default function Product() {
  const { id } = useParams();
  const { data: products, error, refetch } = useProducts();
  const product = products?.find((candidate) => candidate.id === id);

  if (error && !products) return <ErrorNote error={error} onRetry={refetch} />;
  if (!products) return <Loading what="the product" />;
  if (!product) return <Empty title="Product not found" to="/" action="Back to the shop">It may have been removed.</Empty>;

  const others = products.filter((other) => other.id !== id)
    .sort((a, b) => (b.category === product.category) - (a.category === product.category)).slice(0, 4);

  return (
    <div className="page">
      <Link to="/" className="back" viewTransition>Back to the shop</Link>
      {/* The key starts the quantity at 1 again when another product is opened. */}
      <Details key={id} product={product} />
      <section>
        <h2>Goes well with it</h2>
        <div className="grid small">{others.map((other) => <ProductCard key={other.id} product={other} />)}</div>
      </section>
    </div>
  );
}

function Details({ product }) {
  const { add, setCartOpen } = useShop();
  const [quantity, setQuantity] = useState(1);
  const soldOut = product.available === 0;

  return (
    <article className="details">
      <div className={`stage ${tone(product.category)}`}>
        <ProductArt id={product.id} style={{ viewTransitionName: 'product-art' }} />
      </div>
      <div className="details-text">
        <p className="muted">{product.category}</p>
        <h1>{product.name}</h1>
        <p>{product.description}</p>
        <p className="price">{money(product.price)} <StockNote available={product.available} /></p>
        <div className="buy-row">
          <QuantityPicker value={quantity} onChange={setQuantity} label={product.name} />
          <button type="button" className="button large" disabled={soldOut}
            onClick={() => { add(product, quantity, { quiet: true }); setCartOpen(true); }}>
            {soldOut ? 'Sold out' : 'Add to cart'}
          </button>
        </div>
        {!soldOut && <p className="hint">{product.available} in stock. This number changes live as people order.</p>}
      </div>
    </article>
  );
}
