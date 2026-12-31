import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import Icon from '../components/Icons.jsx';
import { ErrorNote } from '../components/Notices.jsx';
import ProductCard, { ProductRow } from '../components/ProductCard.jsx';
import { CATEGORIES, detailsOf } from '../lib/catalogue.js';
import { plural } from '../lib/format.js';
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

const inSpecs = (word) => (product) =>
  Object.values(detailsOf(product.id)?.specs ?? {}).some((value) => value.toLowerCase().includes(word));

/** Within one group a product must fit any of the picked choices, and it must fit every group. */
const GROUPS = [
  { key: 'category', title: 'Category', single: true,
    choices: CATEGORIES.map(({ name }) => ({ id: name, label: name, fits: (product) => product.category === name })) },
  { key: 'price', title: 'Price', choices: [
    { id: 'under-1000', label: 'Under ₹1,000', fits: ({ price }) => price < 1000 },
    { id: '1000-5000', label: '₹1,000 to ₹5,000', fits: ({ price }) => price >= 1000 && price < 5000 },
    { id: '5000-15000', label: '₹5,000 to ₹15,000', fits: ({ price }) => price >= 5000 && price < 15000 },
    { id: 'over-15000', label: '₹15,000 and more', fits: ({ price }) => price >= 15000 },
  ] },
  { key: 'connection', title: 'Connection', choices: [
    { id: 'bluetooth', label: 'Bluetooth', fits: inSpecs('bluetooth') },
    { id: 'usb-c', label: 'USB-C', fits: inSpecs('usb-c') },
  ] },
  // Only shown while something is sold out. Otherwise it could not change anything.
  { key: 'stock', title: 'Availability', choices: [
    { id: 'available', label: 'In stock', fits: ({ available }) => available !== 0 },
  ] },
];

/**
 * The filters live in the address, so back, reload and a shared link all keep them. The page itself
 * follows a draft that changes at once. The address comes a moment later, because it is slower
 * and Safari allows only 100 address changes in 10 seconds.
 */
function useDraftParams() {
  const [address, setAddress] = useSearchParams();
  const [draft, setDraft] = useState(null);
  const sent = useRef(address.toString());

  useEffect(() => {
    if (!draft) return undefined;
    const timer = setTimeout(() => {
      sent.current = draft.toString();
      setAddress(draft, { replace: true, preventScrollReset: true });
    }, 150);
    return () => clearTimeout(timer);
  }, [draft]);

  // The draft has arrived in the address, or a link or the back button chose something else.
  useEffect(() => {
    const now = address.toString();
    const fromElsewhere = now !== sent.current;
    sent.current = now;
    setDraft((current) => (fromElsewhere || current?.toString() === now ? null : current));
  }, [address]);

  const params = draft ?? address;
  return [params, (change) => {
    const next = new URLSearchParams(params);
    change(next);
    setDraft(next);
  }];
}

function useFilters() {
  const [params, write] = useDraftParams();
  const put = (next, key, value) => (value ? next.set(key, value) : next.delete(key));

  const picked = Object.fromEntries(GROUPS.map(({ key, choices }) => {
    const ids = (params.get(key) ?? '').split(',');
    return [key, choices.filter(({ id }) => ids.includes(id))];
  }));

  return {
    search: params.get('q') ?? '',
    sort: SORTS[params.get('sort')] ? params.get('sort') : 'featured',
    picked,
    toggle: ({ key, single }, choice) => write((next) => {
      const others = picked[key].filter((other) => other !== choice);
      const isOn = others.length < picked[key].length;
      put(next, key, (isOn ? others : [...(single ? [] : others), choice]).map(({ id }) => id).join(','));
    }),
    setSort: (sort) => write((next) => put(next, 'sort', sort !== 'featured' && sort)),
    clearSearch: () => write((next) => next.delete('q')),
    clearFilters: () => write((next) => GROUPS.forEach(({ key }) => next.delete(key))),
  };
}

export default function Shop() {
  const { products, live, error, refetch } = useProducts();
  const ratings = useRatings();
  const filters = useFilters();
  const { search, sort, picked, toggle, setSort, clearSearch, clearFilters } = filters;
  const sheet = useRef(null);

  const category = picked.category[0]?.id;
  const title = search ? `Results for “${search}”` : category ?? 'All products';
  useTitle(title);

  const found = searchProducts(products, search);
  const fitsGroup = (key, product) => picked[key].length === 0 || picked[key].some(({ fits }) => fits(product));
  const shown = found.filter((product) => GROUPS.every(({ key }) => fitsGroup(key, product)));
  if (SORTS[sort].compare) shown.sort(SORTS[sort].compare(ratings));

  // Behind each choice: how many products it shows together with the filters of the other groups.
  const groups = GROUPS
    .map((group) => ({ ...group, choices: group.choices.map((choice) => ({
      choice,
      isOn: picked[group.key].includes(choice),
      count: found.filter((product) => choice.fits(product)
        && GROUPS.every(({ key }) => key === group.key || fitsGroup(key, product))).length,
    })) }))
    .filter(({ key, choices }) => choices.some(({ isOn }) => isOn)
      || (key === 'stock' ? found.some(({ available }) => available === 0) : choices.some(({ count }) => count > 0)));
  const active = GROUPS.flatMap((group) => picked[group.key].map((choice) => ({ group, choice })));
  const hasRatings = Object.keys(ratings).length > 0;

  return (
    <div className="page shop">
      <header className="shop-title">
        <h1>{title}</h1>
        <p className="muted" role="status">{plural(shown.length, 'product')}{!live && !error && '. Checking the live stock…'}</p>
      </header>
      {error && !live && <ErrorNote error={new Error('Prices and stock may be out of date, because the server did not answer.')} onRetry={refetch} />}

      <div className="shop-columns">
        <aside className="shop-side" aria-label="Filters"><Groups groups={groups} toggle={toggle} /></aside>

        <div className="shop-results">
          <div className="shop-tools">
            <button type="button" className="button small outline filter-button" onClick={() => sheet.current.showModal()}>
              <Icon name="filter" size={18} />Filters{active.length > 0 && ` (${active.length})`}
            </button>
            <label className="sort">
              <span>Sort by</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                {Object.entries(SORTS).filter(([key]) => key !== 'rating' || hasRatings || sort === 'rating')
                  .map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          </div>

          {(active.length > 0 || search) && (
            <div className="active-filters" role="group" aria-label="Active filters">
              {search && <Active label={`“${search}”`} onRemove={clearSearch} />}
              {active.map(({ group, choice }) => <Active key={choice.id} label={choice.label} onRemove={() => toggle(group, choice)} />)}
              {active.length > 1 && <button type="button" className="link" onClick={clearFilters}>Clear filters</button>}
            </div>
          )}

          {shown.length > 0 ? (
            <div className="grid">{shown.map((product) => <ProductCard key={product.id} product={product} />)}</div>
          ) : (
            <>
              <div className="nothing">
                <h2>Nothing matches</h2>
                {found.length > 0 ? (
                  <>
                    <p>{plural(found.length, 'product')} would match without the filters.</p>
                    <button type="button" className="button" onClick={clearFilters}>Clear filters</button>
                  </>
                ) : (
                  <>
                    <p>Try a shorter or simpler word, such as chair, light or keyboard.</p>
                    <button type="button" className="button" onClick={clearSearch}>Show all products</button>
                  </>
                )}
              </div>
              <ProductRow title="Or look at these" products={products.slice(0, 4)} />
            </>
          )}
        </div>
      </div>

      <dialog ref={sheet} className="sheet" aria-label="Filters" onClick={(event) => event.target === sheet.current && sheet.current.close()}>
        <div className="sheet-body">
          <header>
            <h2>Filters</h2>
            <button type="button" className="icon-button" aria-label="Close filters" onClick={() => sheet.current.close()}><Icon name="close" /></button>
          </header>
          <div className="sheet-groups"><Groups groups={groups} toggle={toggle} /></div>
          <footer>
            <button type="button" className="button outline large" disabled={active.length === 0} onClick={clearFilters}>Clear</button>
            <button type="button" className="button large grow" onClick={() => sheet.current.close()}>Show {plural(shown.length, 'product')}</button>
          </footer>
        </div>
      </dialog>
    </div>
  );
}

function Groups({ groups, toggle }) {
  return groups.map((group) => (
    <fieldset key={group.key} className="filter-group">
      <legend>{group.title}</legend>
      {group.choices.map(({ choice, isOn, count }) => (
        <label key={choice.id}>
          <input type="checkbox" checked={isOn} disabled={count === 0 && !isOn} onChange={() => toggle(group, choice)} />
          <span>{choice.label}</span><small>{count}</small>
        </label>
      ))}
    </fieldset>
  ));
}

const Active = ({ label, onRemove }) => (
  <button type="button" onClick={onRemove} aria-label={`Remove ${label}`}>{label}<Icon name="close" size={16} /></button>
);
