import { useState } from 'react';
import { createOrder } from './api.js';

export default function OrderForm({ products, onCreated }) {
  const [customerName, setCustomerName] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const productId = selectedId || products[0]?.id || '';

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await createOrder({ customerName, productId, quantity: Number(quantity) });
      setQuantity(1);
      onCreated();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Place an order</h2>
      <label>
        Customer name
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={100} required />
      </label>
      <label>
        Product
        <select value={productId} onChange={(e) => setSelectedId(e.target.value)} required>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} ({product.available} in stock)
            </option>
          ))}
        </select>
      </label>
      <label>
        Quantity
        <input type="number" min="1" max="100" value={quantity}
          onChange={(e) => setQuantity(e.target.value)} required />
      </label>
      <button disabled={saving || !productId}>{saving ? 'Saving…' : 'Place order'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
