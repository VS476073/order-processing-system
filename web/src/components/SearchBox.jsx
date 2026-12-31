import { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { money } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';
import { searchProducts } from '../lib/search.js';
import Icon from './Icons.jsx';
import ProductPicture from './ProductPicture.jsx';

/** Search with suggestions while typing. Arrow keys choose one, Enter opens it or shows all results. */
export default function SearchBox({ onLeave, autoFocus = false }) {
  const { products } = useProducts();
  const navigate = useNavigate();
  const listId = useId();
  const input = useRef(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(-1);

  const term = text.trim();
  const found = term ? searchProducts(products, term).slice(0, 5) : [];
  const showList = open && term !== '';

  function go(path) {
    setOpen(false);
    setText('');
    input.current.blur();
    onLeave?.();
    navigate(path, { viewTransition: true });
  }

  function handleKey(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length > 0) {
      event.preventDefault();
      // One place past the last suggestion means: none is chosen, Enter shows all results.
      setChosen((chosen + step + found.length + 1) % (found.length + 1));
    }
    if (event.key === 'Escape') setOpen(false);
  }

  return (
    <form className="search" role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (found[chosen]) go(`/product/${found[chosen].id}`);
        else if (term) go(`/shop?q=${encodeURIComponent(term)}`);
      }}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <Icon name="search" size={20} />
      <input ref={input} type="search" name="q" placeholder="Search products" autoComplete="off" autoFocus={autoFocus}
        aria-label="Search products" role="combobox" aria-expanded={showList} aria-controls={listId}
        aria-activedescendant={found[chosen] ? `${listId}-${chosen}` : undefined}
        value={text} onFocus={() => setOpen(true)} onKeyDown={handleKey}
        onChange={(event) => { setText(event.target.value); setOpen(true); setChosen(-1); }} />
      {showList && (
        <div className="suggestions">
          <ul id={listId} role="listbox" aria-label="Suggestions">
            {found.map((product, index) => (
              <li key={product.id} id={`${listId}-${index}`} role="option" aria-selected={index === chosen}
                // Before the field loses focus, which would close the list first.
                onPointerDown={(event) => event.preventDefault()} onClick={() => go(`/product/${product.id}`)}>
                <span className="thumb"><ProductPicture id={product.id} sizes="52px" /></span>
                <span>{product.name}<small>{product.category}</small></span>
                <b>{money(product.price)}</b>
              </li>
            ))}
          </ul>
          {found.length === 0
            ? <p>Nothing matches “{term}”. Try a word like chair, light or keyboard.</p>
            : <button type="submit" className="link" onPointerDown={(event) => event.preventDefault()}>See all results for “{term}”</button>}
        </div>
      )}
    </form>
  );
}
