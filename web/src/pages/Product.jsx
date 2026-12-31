import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import Icon from '../components/Icons.jsx';
import { categoryPath } from '../components/Layout.jsx';
import { Empty, Loading } from '../components/Notices.jsx';
import { ProductRow, StockNote } from '../components/ProductCard.jsx';
import ProductPicture, { VIEWS } from '../components/ProductPicture.jsx';
import QuantityPicker from '../components/QuantityPicker.jsx';
import Reviews from '../components/Reviews.jsx';
import SaveButton from '../components/SaveButton.jsx';
import Stars from '../components/Stars.jsx';
import { detailsOf } from '../lib/catalogue.js';
import { DELIVERY } from '../lib/delivery.js';
import { money, plural } from '../lib/format.js';
import { useProducts, useRatings } from '../lib/queries.js';
import { limitOf, useCartDrawer, useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';

export default function Product() {
  const { id } = useParams();
  const { products, live, error } = useProducts();
  const { remember, recentIds } = useShop();
  const product = products.find((candidate) => candidate.id === id);
  const exists = Boolean(product);
  useTitle(product?.name);

  useEffect(() => {
    if (exists) remember(id);
  }, [exists, id, remember]);

  // A product that an admin added is not in the built-in catalogue, so wait for the server before giving up.
  if (!product && !live && !error) return <Loading what="the product" />;
  if (!product) return <Empty title="Product not found" to="/shop" action="All products">It may have been removed.</Empty>;

  const find = (ids) => ids.map((other) => products.find((candidate) => candidate.id === other)).filter(Boolean);
  const pairs = find(detailsOf(id)?.pairs ?? products.map((other) => other.id).filter((other) => other !== id)).slice(0, 4);

  return (
    <div className="page">
      <nav className="crumbs" aria-label="You are here">
        <Link to="/shop" viewTransition>Shop</Link><Link to={categoryPath(product.category)} viewTransition>{product.category}</Link>
      </nav>
      {/* The key starts the pictures and the quantity again when another product is opened. */}
      <article className="details" key={id}>
        <Gallery product={product} />
        <Buy product={product} live={live} />
      </article>
      <Facts id={id} />
      <Reviews product={product} />
      <ProductRow title="Goes well with it" products={pairs} />
      <ProductRow title="You looked at" products={find(recentIds.filter((other) => other !== id)).slice(0, 4)} />
    </div>
  );
}

/** Swipe or use the small pictures. The browser's own scrolling does the swiping. */
function Gallery({ product }) {
  const strip = useRef(null);
  const [current, setCurrent] = useState(0);
  const views = detailsOf(product.id) ? VIEWS : [1];

  function show(index) {
    strip.current.scrollTo({ left: index * strip.current.clientWidth, behavior: 'smooth' });
  }

  return (
    <div className="gallery">
      <div className="gallery-strip" ref={strip} tabIndex={0} role="group" aria-label={`Pictures of ${product.name}`}
        onScroll={(event) => setCurrent(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}>
        {views.map((view) => (
          <ProductPicture key={view} id={product.id} view={view} eager={view === 1} sizes="(max-width: 760px) 100vw, 640px"
            name={`${product.name}, picture ${view} of ${views.length}`}
            style={view === 1 ? { viewTransitionName: 'product-picture' } : undefined} />
        ))}
      </div>
      {views.length > 1 && (
        <div className="gallery-thumbs" role="group" aria-label="Choose a picture">
          {views.map((view, index) => (
            <button key={view} type="button" aria-label={`Picture ${view}`} aria-pressed={index === current} onClick={() => show(index)}>
              <ProductPicture id={product.id} view={view} sizes="88px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Buy({ product, live }) {
  const { add } = useShop();
  const cart = useCartDrawer();
  const rating = useRatings()[product.id];
  const [wanted, setWanted] = useState(1);
  const limit = limitOf(product);
  const soldOut = limit === 0;
  const quantity = Math.min(wanted, Math.max(limit, 1));

  return (
    <div className="buy">
      <h1>{product.name}</h1>
      <a className="buy-rating" href="#reviews" onClick={(event) => {
        event.preventDefault();
        document.getElementById('reviews').scrollIntoView({ behavior: 'smooth' });
      }}>
        {rating ? <><Stars value={rating.average} />{plural(rating.count, 'review')}</> : 'No reviews yet'}
      </a>
      <p className="buy-text">{product.description}</p>
      <p className="price">{money(product.price)}</p>
      <p className="availability">
        {!live ? 'Checking the stock…' : soldOut ? <StockNote available={0} />
          : product.available <= 5 ? <StockNote available={product.available} />
            : <span className="stock in">In stock</span>}
        {soldOut && ' New stock arrives every few minutes.'}
      </p>

      <div className="buy-row">
        <QuantityPicker product={product} value={quantity} onChange={setWanted} />
        <button type="button" className="button accent large grow" disabled={soldOut}
          onClick={() => add(product, quantity, { quiet: true }) && cart.open()}>
          {soldOut ? 'Sold out' : 'Add to cart'}
        </button>
        <SaveButton product={product} className="outlined" />
      </div>

      <ul className="buy-notes">
        <li><Icon name="truck" /><span><b>{DELIVERY.Standard.label}: {DELIVERY.Standard.fee(product.price) ? money(79) : 'free'}</b>Arrives about {DELIVERY.Standard.minutes} minutes after payment in this demo</span></li>
        <li><Icon name="bolt" /><span><b>{DELIVERY.Express.label}: {money(DELIVERY.Express.fee())}</b>About {DELIVERY.Express.minutes} minutes</span></li>
        <li><Icon name="undo" /><span><b>Change your mind</b>Cancel for a full refund until the order ships</span></li>
      </ul>
    </div>
  );
}

function Facts({ id }) {
  const details = detailsOf(id);
  if (!details) return null;
  return (
    <section className="facts-columns">
      <div>
        <h2>Why you will like it</h2>
        <ul className="points">{details.points.map((point) => <li key={point}><Icon name="check" size={20} />{point}</li>)}</ul>
        <h3>In the box</h3>
        <p className="muted">{details.box.join(', ')}</p>
      </div>
      <div>
        <h2>Specifications</h2>
        <dl className="specs">
          {Object.entries(details.specs).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
    </section>
  );
}
