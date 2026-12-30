import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useLiveUpdates } from '../lib/live.js';
import { useAccount } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import CartDrawer from './CartDrawer.jsx';
import Icon from './Icons.jsx';

const LINKS = [
  { to: '/', label: 'Shop', icon: 'shop' },
  { to: '/orders', label: 'Orders', icon: 'box' },
  { to: '/system', label: 'Live system', icon: 'flow' },
  { to: '/admin', label: 'Dashboard', icon: 'chart' },
];

export default function Layout() {
  const { data: account } = useAccount();
  const { count, setCartOpen, dark, toggleTheme, toast } = useShop();
  const live = useLiveUpdates(account?.role);

  return (
    <>
      <a className="skip" href="#main" onClick={(event) => {
        event.preventDefault();
        document.getElementById('main').focus();
      }}>Skip to content</a>

      <header className="top">
        <NavLink to="/" className="logo" viewTransition>Deskmate</NavLink>
        <nav aria-label="Main">
          {LINKS.map((link) => <NavLink key={link.to} to={link.to} end={link.to === '/'} viewTransition>{link.label}</NavLink>)}
        </nav>
        <div className="top-actions">
          <span className={live ? 'live on' : 'live'} title={live ? 'Prices, stock and orders update by themselves' : 'Connecting to live updates'}>
            {live ? 'Live' : 'Connecting'}
          </span>
          <button type="button" className="icon-button" onClick={toggleTheme}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Icon name={dark ? 'sun' : 'moon'} />
          </button>
          <NavLink to="/account" className="icon-button" aria-label={account ? `Account of ${account.name}` : 'Sign in'} viewTransition>
            <Icon name="user" />
          </NavLink>
          <button type="button" className="icon-button cart-button" onClick={() => setCartOpen(true)} aria-label={`Cart, ${count} items`}>
            <Icon name="cart" />
            {count > 0 && <span className="badge" key={count}>{count}</span>}
          </button>
        </div>
      </header>

      <main id="main" tabIndex={-1}><Outlet /></main>

      <footer className="bottom">
        <p>Deskmate is a demo store. Nothing is sold, charged or delivered.</p>
        <a href="https://github.com/vs476073/order-processing-system">Source code on GitHub</a>
      </footer>

      <nav className="tabs" aria-label="Main">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === '/'} viewTransition>
            <Icon name={link.icon} />{link.label}
          </NavLink>
        ))}
        <button type="button" onClick={() => setCartOpen(true)}>
          <span className="cart-button"><Icon name="cart" />{count > 0 && <span className="badge" key={count}>{count}</span>}</span>Cart
        </button>
      </nav>

      <CartDrawer />
      <div className="toast-area" role="status">{toast && <p className="toast" key={toast.id}><Icon name="check" size={18} />{toast.text}</p>}</div>
      <ScrollRestoration />
    </>
  );
}
