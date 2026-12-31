import { Empty } from '../components/Notices.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { useProducts } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';

export default function Saved() {
  useTitle('Saved products');
  const { products } = useProducts();
  const { savedIds } = useShop();
  const saved = savedIds.map((id) => products.find((product) => product.id === id)).filter(Boolean);

  if (saved.length === 0) {
    return <Empty icon="heart" title="Nothing saved yet" to="/shop" action="Go to the shop">Touch the heart on a product to keep it here for later.</Empty>;
  }
  return (
    <div className="page">
      <h1>Saved products</h1>
      <p className="muted">Kept in this browser.</p>
      <div className="grid">{saved.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    </div>
  );
}
