import { useState } from 'react';
import { Link } from 'react-router';
import { money } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import spots from '../lib/spots.json';
import Icon from './Icons.jsx';

// The tall picture for phones shows fewer products. The buttons must stay large enough to touch.
const TALL_SPOTS = ['lamp', 'monitor', 'headphones', 'speakers', 'keyboard'];

const Picture = ({ time, hidden }) => (
  <picture className={hidden ? 'hidden' : ''}>
    <source media="(max-width: 760px)" srcSet={`/scene/tall-${time}-700.webp 700w, /scene/tall-${time}-1100.webp 1100w`} sizes="100vw" />
    <img src={`/scene/wide-${time}-1200.webp`} srcSet={`/scene/wide-${time}-1200.webp 1200w, /scene/wide-${time}-2040.webp 2040w`}
      sizes="100vw" alt="" fetchPriority={hidden ? 'low' : 'high'} />
  </picture>
);

/** The front page picture. Everything on the desk can be bought, and the lamp switches between day and night. */
export default function DeskScene({ children }) {
  const { dark, toggleTheme, add } = useShop();
  const { products } = useProducts();
  const [openKey, setOpenKey] = useState(null);
  // The other picture is loaded when the lamp is used, not before.
  const [bothLoaded, setBothLoaded] = useState(false);

  return (
    <section className="hero">
      <div className="scene">
        {(!dark || bothLoaded) && <Picture time="day" hidden={dark} />}
        {(dark || bothLoaded) && <Picture time="night" hidden={!dark} />}
        {['wide', 'tall'].map((shape) => Object.entries(spots[shape]).map(([id, [x, y]]) => {
          const product = products.find((candidate) => candidate.id === id);
          if (!product || (shape === 'tall' && !TALL_SPOTS.includes(id))) return null;
          const key = shape + id;
          const isOpen = openKey === key;
          return (
            <div key={key} className={`spot ${shape}`} style={{ left: `${x}%`, top: `${y}%` }}>
              <button type="button" aria-expanded={isOpen} aria-label={`${product.name}, ${money(product.price)}`}
                onClick={() => setOpenKey(isOpen ? null : key)} />
              {isOpen && (
                <div className={`spot-card ${x < 30 ? 'from-left' : x > 70 ? 'from-right' : ''}`}>
                  <Link to={`/product/${id}`} viewTransition>{product.name}</Link>
                  <span>
                    <b>{money(product.price)}</b>
                    <button type="button" className="button small" disabled={product.available === 0} onClick={() => { add(product); setOpenKey(null); }}>
                      {product.available === 0 ? 'Sold out' : 'Add'}
                    </button>
                  </span>
                </div>
              )}
            </div>
          );
        }))}
      </div>
      <div className="hero-text">{children}</div>
      <button type="button" className="lamp-switch" aria-label={dark ? 'Back to day' : 'Switch on the lamp'} onPointerEnter={() => setBothLoaded(true)}
        onClick={() => { setBothLoaded(true); toggleTheme(); }}>
        <Icon name={dark ? 'sun' : 'moon'} size={18} />{dark ? 'Back to day' : 'Switch on the lamp'}
      </button>
    </section>
  );
}
