import { useState } from 'react';
import { useSearchParams } from 'react-router';
import Icon from '../components/Icons.jsx';
import { ErrorNote } from '../components/Notices.jsx';
import ProductCard, { ProductRow } from '../components/ProductCard.jsx';
import { CATEGORIES } from '../lib/catalogue.js';
import { money, plural } from '../lib/format.js';
import { useProducts, useRatings } from '../lib/queries.js';
import { searchProducts } from '../lib/search.js';
import { useTitle } from '../lib/title.js';

const SORTS = {
  featured: { label: 'Featured' },
  low: { label: 'Price: low to high', compare: () => (a, b) => a.price - b.price },
  high: { label: 'Price: high to low', compare: () => (a, b) => b.price - a.price },
  rating: { label: 'Best reviews', compare: (ratings) => (a, b) => (ratings[b.id]?.average ?? 0) - (ratings[a.id]?.average ?? 0) },
  name: { label: 'Name', compare: () => (a, b) => a.name.localeCompare(b.name) },
};

/** The filters live in the address, so back, reload and a shared link all keep them. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  return {
    search: params.get('q') ?? '',
    category: params.get('category') ?? '',
    max: Number(params.get('max')) || null,
    inStock: params.has('available'),
    sort: SORTS[params.get('sort')] ? params.get('sort') : 'featured',
    set: (changes) => setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace: true, preventScrollReset: true }),
    clear: () => setParams({}, { replace: true, preventScrollReset: true }),
  };
}

export default function Shop() {
  const { products, live, error, refetch } = useProducts();
  const ratings = useRatings();
  const { search, category, max, inStock, sort, set, clear } = useFilters();
  const [showFilters, setShowFilters] = useState(false);

  const title = search ? `Results for “${search}”` : category || 'All products';
  useTitle(title);

  const highest = Math.max(...products.map((product) => product.price));
  const limit = Math.min(max ?? highest, highest);
  const filterCount = (limit < highest) + inStock;
  const shown = searchProducts(products, search).filter((product) =>
    (!category || product.category === category) && product.price <= limit && (!inStock || product.available !== 0));
  if (SORTS[sort].compare) shown.sort(SORTS[sort].compare(ratings));

  return (
    <div className="page shop">
      <header className="shop-title">
        <h1>{title}</h1>
        <p className="muted" role="status">{plural(shown.length, 'product')}{!live && !error && '. Checking the live stock…'}</p>
      </header>
      {error && !live && <ErrorNote error={new Error('Prices and stock may be out of date, because the server did not answer.')} onRetry={refetch} />}

      <div className="chips" role="group" aria-label="Category">
        {['', ...CATEGORIES.map(({ name }) => name)].map((name) => (
          <button key={name} type="button" aria-pressed={category === name} onClick={() => set({ category: name })}>{name || 'All'}</button>
        ))}
      </div>

      <div className="shop-tools">
        <button type="button" className="button small outline filter-button" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          <Icon name="filter" size={18} />Filters{filterCount > 0 && ` (${filterCount})`}
        </button>
        <div className={showFilters ? 'filters open' : 'filters'}>
          <label className="price-range">
            <span>Up to <b>{money(limit)}</b></span>
            <input type="range" min="0" max="100" value={toSlider(limit, highest)}
              onChange={(event) => set({ max: fromSlider(Number(event.target.value), highest) })} />
          </label>
          <label className="check"><input type="checkbox" checked={inStock} onChange={(event) => set({ available: event.target.checked && '1' })} />In stock only</label>
        </div>
        <label className="sort">
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={(event) => set({ sort: event.target.value !== 'featured' && event.target.value })}>
            {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>

      {shown.length > 0 ? (
        <div className="grid">{shown.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      ) : (
        <>
          <div className="nothing">
            <h2>Nothing matches</h2>
            <p>{search ? 'Try a shorter or simpler word, such as chair, light or keyboard.' : 'Try a higher price or another category.'}</p>
            <button type="button" className="button" onClick={clear}>Show all products</button>
          </div>
          <ProductRow title="Or look at these" products={products.slice(0, 4)} />
        </>
      )}
    </div>
  );
}

// Most products are cheap and a few are expensive, so the slider moves in small steps at the
// low end and in large steps at the high end. The right end means "no limit".
const LOWEST = 400;
const toSlider = (price, highest) => Math.round(100 * Math.sqrt(Math.max(price - LOWEST, 0) / (highest - LOWEST)));
const fromSlider = (place, highest) =>
  (place >= 100 ? null : Math.round((LOWEST + ((place / 100) ** 2) * (highest - LOWEST)) / 100) * 100 || LOWEST);
