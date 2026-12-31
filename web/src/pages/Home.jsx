import { Link } from 'react-router';
import DeskScene from '../components/DeskScene.jsx';
import Icon from '../components/Icons.jsx';
import { categoryPath } from '../components/Layout.jsx';
import { ProductRow } from '../components/ProductCard.jsx';
import ProductPicture from '../components/ProductPicture.jsx';
import { CATEGORIES, SETUP } from '../lib/catalogue.js';
import { FREE_FROM } from '../lib/delivery.js';
import { money } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';
import { useCartDrawer, useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';

export default function Home() {
  useTitle();
  const { products } = useProducts();
  const { recentIds } = useShop();
  const recent = recentIds.map((id) => products.find((product) => product.id === id)).filter(Boolean).slice(0, 4);

  return (
    <>
      <DeskScene>
        <h1>A desk you want to sit down at</h1>
        <p>Everything in this picture is for sale.</p>
        <Link to="/shop" className="button large" viewTransition>Shop all products</Link>
      </DeskScene>

      <ul className="promises">
        <li><Icon name="truck" />Free delivery from {money(FREE_FROM)}</li>
        <li><Icon name="undo" />Cancel until it ships</li>
        <li><Icon name="star" />Reviews only from real buyers</li>
      </ul>

      <div className="page home">
        <section>
          <h2 className="sr-only">Categories</h2>
          <div className="categories">
            {CATEGORIES.map(({ name, text, picture }) => (
              <Link key={name} to={categoryPath(name)} className="category" viewTransition>
                <ProductPicture id={picture} sizes="(max-width: 760px) 48vw, 300px" />
                <strong>{name}</strong><span>{text}</span>
              </Link>
            ))}
          </div>
        </section>

        <ProductRow title="Start here" products={products.slice(0, 4)}>
          <Link to="/shop" className="more" viewTransition>All products<Icon name="arrow" size={18} /></Link>
        </ProductRow>

        <Setup products={products} />

        <ProductRow title="You looked at" products={recent} />
      </div>
    </>
  );
}

/** Four products that work together, added to the cart with one button. */
function Setup({ products }) {
  const { add, say } = useShop();
  const cart = useCartDrawer();
  const items = SETUP.map((id) => products.find((product) => product.id === id)).filter(Boolean);
  const available = items.filter((product) => product.available !== 0);

  function addAll() {
    const added = available.filter((product) => add(product, 1, { quiet: true }));
    if (added.length > 0) cart.open();
    else say('Your cart already has all of them');
  }

  return (
    <section className="setup">
      <div className="setup-text">
        <h2>From laptop to real workplace</h2>
        <p>Lift the screen, type on a proper keyboard and light the room. Four things turn any table into a desk.</p>
        <ul>
          {items.map((product) => (
            <li key={product.id}><Link to={`/product/${product.id}`} viewTransition>{product.name}</Link><span>{product.available === 0 ? 'Sold out' : money(product.price)}</span></li>
          ))}
        </ul>
        <button type="button" className="button accent large" disabled={available.length === 0} onClick={addAll}>
          Add {available.length === items.length ? 'all four' : 'these'} for {money(available.reduce((sum, product) => sum + product.price, 0))}
        </button>
      </div>
      <div className="setup-pictures" aria-hidden="true">
        {SETUP.map((id) => <ProductPicture key={id} id={id} sizes="(max-width: 760px) 44vw, 320px" />)}
      </div>
    </section>
  );
}
