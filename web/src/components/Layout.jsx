import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { CATEGORIES } from '../lib/catalogue.js';
import { useLiveUpdates } from '../lib/live.js';
import { useAccount } from '../lib/queries.js';
import { useCartDrawer, useShop } from '../lib/shop.jsx';
import CartDrawer from './CartDrawer.jsx';
import Icon from './Icons.jsx';
import SearchBox from './SearchBox.jsx';

export const categoryPath = (name) => `/shop?category=${encodeURIComponent(name)}`;

export default function Layout() {
  const { data: account } = useAccount();
  const { count, savedIds, dark, toggleTheme, toast } = useShop();
  const cart = useCartDrawer();
  const { search } = useLocation();
  const searchDialog = useRef(null);
  useLiveUpdates(account?.role);

  // Press / to search from anywhere.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== '/' || event.target.closest('input, select, textarea, dialog')) return;
      event.preventDefault();
      document.querySelector('.top .search input').focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <a className="skip" href="#main" onClick={(event) => {
        event.preventDefault();
        document.getElementById('main').focus();
      }}>Skip to content</a>

      <div className="demo-bar">
        <span>Demo store<span className="wide-only">: nothing is sold or charged</span></span>
        <nav aria-label="Behind the store">
          <NavLink to="/system" viewTransition>Live system</NavLink>
          <NavLink to="/admin" viewTransition>Dashboard</NavLink>
          <a href="https://github.com/vs476073/order-processing-system" className="wide-only">Source code</a>
        </nav>
      </div>

      <header className="top">
        <Link to="/" className="logo" viewTransition>Deskmate</Link>
        <nav aria-label="Categories">
          {CATEGORIES.map(({ name }) => (
            <Link key={name} to={categoryPath(name)} viewTransition
              aria-current={new URLSearchParams(search).get('category') === name ? 'page' : undefined}>{name}</Link>
          ))}
        </nav>
        <SearchBox />
        <div className="top-actions">
          <button type="button" className="icon-button search-button" aria-label="Search" onClick={() => searchDialog.current.showModal()}>
            <Icon name="search" />
          </button>
          <button type="button" className="icon-button" onClick={toggleTheme}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Icon name={dark ? 'sun' : 'moon'} />
          </button>
          <NavLink to="/saved" className="icon-button top-only" aria-label={`Saved products, ${savedIds.length}`} viewTransition><Icon name="heart" /></NavLink>
          <NavLink to="/account" className="icon-button" aria-label={account ? `Account of ${account.name}` : 'Sign in'} viewTransition>
            <Icon name="user" />
          </NavLink>
          <button type="button" className="icon-button top-only" onClick={cart.open} aria-label={`Cart, ${count} items`}>
            <Icon name="cart" /><Badge count={count} />
          </button>
        </div>
      </header>

      <dialog ref={searchDialog} className="search-dialog" aria-label="Search"
        onClick={(event) => event.target === searchDialog.current && searchDialog.current.close()}>
        <SearchBox autoFocus onLeave={() => searchDialog.current.close()} />
        <button type="button" className="icon-button" aria-label="Close search" onClick={() => searchDialog.current.close()}><Icon name="close" /></button>
      </dialog>

      <main id="main" tabIndex={-1}><Outlet /></main>

      <footer className="bottom">
        <div className="bottom-columns">
          <div>
            <Link to="/" className="logo" viewTransition>Deskmate</Link>
            <p>Good things for the place where you work. A demo store: nothing is sold, charged or delivered.</p>
          </div>
          <nav aria-label="Shop">
            <h2>Shop</h2>
            <Link to="/shop" viewTransition>All products</Link>
            {CATEGORIES.map(({ name }) => <Link key={name} to={categoryPath(name)} viewTransition>{name}</Link>)}
          </nav>
          <nav aria-label="Help">
            <h2>Help</h2>
            <Link to="/orders" viewTransition>Your orders</Link>
            <Link to="/help" viewTransition>Delivery and cancelling</Link>
            <Link to="/account" viewTransition>Account</Link>
          </nav>
          <nav aria-label="Behind the store">
            <h2>Behind the store</h2>
            <Link to="/system" viewTransition>Live system</Link>
            <Link to="/admin" viewTransition>Dashboard</Link>
            <a href="https://github.com/vs476073/order-processing-system">Source code on GitHub</a>
          </nav>
        </div>
      </footer>

      <nav className="tabs" aria-label="Main">
        <Tab to="/" end icon="home">Home</Tab>
        <Tab to="/shop" icon="shop">Shop</Tab>
        <Tab to="/saved" icon="heart">Saved</Tab>
        <Tab to="/orders" icon="box">Orders</Tab>
        <button type="button" onClick={cart.open}><span className="tab-icon"><Icon name="cart" /><Badge count={count} /></span>Cart</button>
      </nav>

      <CartDrawer />
      <div className="toast-area" role="status">{toast && <p className="toast" key={toast.id}>{toast.text}</p>}</div>
      {/* Filters change the address but not the place on the page. */}
      <ScrollRestoration />
    </>
  );
}

const Badge = ({ count }) => (count > 0 ? <span className="badge" key={count}>{count}</span> : null);

const Tab = ({ icon, children, ...link }) => (
  <NavLink viewTransition {...link}><span className="tab-icon"><Icon name={icon} /></span>{children}</NavLink>
);
