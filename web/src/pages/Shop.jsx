import { useDeferredValue, useEffect, useRef, useState } from 'react';
import DeskScene from '../components/DeskScene.jsx';
import Icon from '../components/Icons.jsx';
import { ErrorNote } from '../components/Notices.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { money, plural } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';

const CATEGORIES = ['All', 'Computer', 'Audio', 'Furniture', 'Desk extras'];

const SORTS = {
  featured: { label: 'Featured', compare: () => 0 },
  low: { label: 'Price: low to high', compare: (a, b) => a.price - b.price },
  high: { label: 'Price: high to low', compare: (a, b) => b.price - a.price },
  name: { label: 'Name', compare: (a, b) => a.name.localeCompare(b.name) },
};

const FEATURED = ['monitor', 'headphones', 'lamp', 'keyboard', 'plant', 'desk', 'mug', 'speakers', 'chair', 'mouse', 'laptop-stand', 'webcam'];
const featuredFirst = (a, b) => (FEATURED.indexOf(a.id) + 1 || 99) - (FEATURED.indexOf(b.id) + 1 || 99);

/** Every word must appear somewhere, in any order: "black desk" also finds "desk ... black". */
function matches(product, search) {
  const text = `${product.name} ${product.category} ${product.description}`.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

export default function Shop() {
  const { data: products = [], error, isPending, refetch } = useProducts();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [maxPrice, setMaxPrice] = useState(null);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState('featured');
  const searchBox = useRef(null);

  // Typing stays smooth, because React may show the new results a moment later.
  const term = useDeferredValue(search.trim());

  // Press / to jump to the search box.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === '/' && !event.target.closest('input, select, textarea, dialog')) {
        event.preventDefault();
        searchBox.current.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const highest = Math.max(1000, ...products.map((product) => product.price));
  const limit = maxPrice ?? highest;
  const filtered = Boolean(term) || category !== 'All' || limit < highest || inStock;
  const shown = products
    .filter((product) => (category === 'All' || product.category === category)
      && product.price <= limit
      && (!inStock || product.available > 0)
      && matches(product, term))
    .sort(featuredFirst)
    .sort(SORTS[sort].compare);

  function clear() {
    setSearch('');
    setCategory('All');
    setMaxPrice(null);
    setInStock(false);
  }

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Everything on this desk is for sale</h1>
          <p>Tap a product to buy it, or switch on the lamp.</p>
        </div>
        <DeskScene products={products} />
      </section>

      <section className="catalogue">
        <h2 className="sr-only">All products</h2>
        <div className="filters">
          <label className="search">
            <span className="sr-only">Search products</span>
            <Icon name="search" />
            <input ref={searchBox} type="search" value={search} placeholder="Search the shop"
              onChange={(event) => setSearch(event.target.value)} />
            <kbd aria-hidden="true">/</kbd>
          </label>
          <div className="chips" role="group" aria-label="Category">
            {CATEGORIES.map((name) => (
              <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>
            ))}
          </div>
          <div className="filter-row">
            <label className="price-range">
              <span>Up to <b>{money(limit)}</b></span>
              <input type="range" min="0" max={highest} step="1" value={limit}
                onChange={(event) => setMaxPrice(Math.max(400, Number(event.target.value)))} />
            </label>
            <label className="switch">
              <input type="checkbox" checked={inStock} onChange={(event) => setInStock(event.target.checked)} /><span>In stock</span>
            </label>
            <label className="sort">
              <span className="sr-only">Sort by</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          </div>
        </div>

        {error && products.length === 0 && <ErrorNote error={error} onRetry={refetch} />}
        {isPending && <Skeletons />}

        {filtered && (
          <p className="result-count" role="status">
            {plural(shown.length, 'product')} found <button type="button" className="link" onClick={clear}>Clear filters</button>
          </p>
        )}
        <div className="grid">
          {shown.map((product) => (
            <ProductCard key={product.id} product={product} wide={!filtered && sort === 'featured' && ['monitor', 'desk'].includes(product.id)} />
          ))}
        </div>
      </section>
    </>
  );
}

function Skeletons() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <p className="notice" role="status">{slow ? 'The server is waking up. This can take up to a minute.' : 'Loading products…'}</p>
      <div className="grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <div key={index} className="product skeleton" />)}
      </div>
    </>
  );
}
