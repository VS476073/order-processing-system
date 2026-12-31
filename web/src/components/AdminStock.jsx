import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useAccount, useAction, useProducts } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';
import { ErrorNote, Loading } from './Notices.jsx';
import { StockNote } from './ProductCard.jsx';
import ProductPicture from './ProductPicture.jsx';

export default function AdminStock() {
  useTitle('Stock');
  const canManage = useAccount().data?.role === 'Admin';
  const { products, live, error, refetch } = useProducts();
  if (error && !live) return <ErrorNote error={error} onRetry={refetch} />;
  if (!live) return <Loading what="the stock" />;

  return (
    <>
      <h1>Stock</h1>
      <p className="hint">Products below a third of their full stock are filled up automatically every 10 minutes.</p>
      <ul className="panel admin-list">
        {[...products].sort((a, b) => a.available - b.available).map((product) => (
          <StockRow key={product.id} product={product} canManage={canManage} />
        ))}
      </ul>
      {canManage && <NewProduct />}
    </>
  );
}

function StockRow({ product, canManage }) {
  const save = useAction(({ path, body }) => api(`/products/${product.id}/${path}`, body), ['products']);

  function handleSubmit(event, path, field) {
    event.preventDefault();
    const form = event.currentTarget;
    save.mutate({ path, body: { [field]: Number(form.elements[field].value) } }, { onSuccess: () => form.reset() });
  }

  return (
    <li className="stock-row">
      <span className="thumb"><ProductPicture id={product.id} sizes="60px" /></span>
      <span><strong>{product.name}</strong><small>{money(product.price)}</small></span>
      <span className="stock-level"><b>{product.available}</b> in stock <StockNote available={product.available} /></span>
      {canManage && (
        <span className="row-actions">
          <form onSubmit={(event) => handleSubmit(event, 'stock', 'change')}>
            <input name="change" type="number" step="1" min={-product.available} max="10000" placeholder="+10" required aria-label={`Add or remove stock of ${product.name}`} />
            <button className="button small outline" disabled={save.isPending}>Add stock</button>
          </form>
          <form onSubmit={(event) => handleSubmit(event, 'price', 'price')}>
            <input name="price" type="number" step="0.01" min="1" max="1000000" placeholder={product.price} required aria-label={`New price of ${product.name}`} />
            <button className="button small outline" disabled={save.isPending}>Set price</button>
          </form>
        </span>
      )}
      {save.error && <p className="form-error" role="alert">{save.error.message}</p>}
    </li>
  );
}

function NewProduct() {
  const create = useAction((product) => api('/products', product), ['products']);

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const details = Object.fromEntries(new FormData(form));
    create.mutate({ ...details, price: Number(details.price), available: Number(details.available) }, { onSuccess: () => form.reset() });
  }

  return (
    <form className="panel new-product" onSubmit={handleSubmit}>
      <h2>New product</h2>
      <label>Name<input name="name" minLength={2} maxLength={100} required /></label>
      <label>Category<select name="category">{['Computer', 'Audio', 'Furniture', 'Desk extras'].map((name) => <option key={name}>{name}</option>)}</select></label>
      <label className="full">Description<input name="description" maxLength={300} required /></label>
      <label>Price in ₹<input name="price" type="number" min="1" max="1000000" step="0.01" required /></label>
      <label>In stock<input name="available" type="number" min="0" max="10000" required /></label>
      {create.error && <p className="form-error full" role="alert">{create.error.message}</p>}
      <button className="button" disabled={create.isPending}>Add product</button>
    </form>
  );
}
