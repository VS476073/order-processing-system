import { Suspense, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useLiveUpdates } from '../lib/live.js';
import { newQueryClient, useAccount, useSignIn } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';
import '../styles/admin.css';
import Icon from './Icons.jsx';
import { ErrorNote, Loading } from './Notices.jsx';

const PAGES = [
  { to: '/admin', end: true, icon: 'chart', name: 'Sales' },
  { to: '/admin/orders', icon: 'box', name: 'Orders' },
  { to: '/admin/stock', icon: 'shop', name: 'Stock' },
  { to: '/admin/messages', icon: 'flow', name: 'Messages' },
];

/** Its own cache keeps the data of the shop's visitor and of the staff apart. */
export default function BackOffice() {
  const [client] = useState(newQueryClient);
  return <QueryClientProvider client={client}><Frame /></QueryClientProvider>;
}

function Frame() {
  const { data: account, isPending, error, refetch } = useAccount();
  const { dark, toggleTheme } = useShop();
  const signOut = useSignIn();
  const isAdmin = account?.role === 'Admin';
  useLiveUpdates(isAdmin, '/hubs/orders?area=staff');

  return (
    <div className="office">
      <header className="office-bar">
        <Link to="/admin" className="logo">Deskmate{isAdmin && <small>Back office</small>}</Link>
        {isAdmin && (
          <nav aria-label="Back office">
            {PAGES.map(({ icon, name, ...link }) => <NavLink key={name} {...link}><Icon name={icon} />{name}</NavLink>)}
          </nav>
        )}
        <div className="office-actions">
          <button type="button" onClick={toggleTheme}><Icon name={dark ? 'sun' : 'moon'} size={20} /><span>{dark ? 'Light mode' : 'Dark mode'}</span></button>
          <Link to="/"><Icon name="out" size={20} /><span>Open the shop</span></Link>
          {isAdmin && <button type="button" onClick={() => signOut.mutate({ way: 'logout' })}><Icon name="user" size={20} /><span>Sign out</span></button>}
        </div>
      </header>

      <main id="main" tabIndex={-1} className="page">
        {error && !account ? <ErrorNote error={error} onRetry={refetch} />
          : isPending ? <Loading what="the back office" />
            : !isAdmin ? <Gate />
              : <Suspense fallback={<Loading what="the page" />}><Outlet /></Suspense>}
      </main>
      <ScrollRestoration />
    </div>
  );
}

/** All that anyone but the super admin ever sees. The server checks the role again on every request. */
function Gate() {
  useTitle('Sign in');
  const signIn = useSignIn();

  return (
    <form className="office-gate" onSubmit={(event) => {
      event.preventDefault();
      signIn.mutate({ way: 'login', ...Object.fromEntries(new FormData(event.currentTarget)) });
    }}>
      <h1>Sign in</h1>
      <label>Email<input name="email" type="email" autoComplete="username" maxLength={200} required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" maxLength={100} required /></label>
      {signIn.error && <p className="form-error" role="alert">{signIn.error.message}</p>}
      <button className="button accent large" disabled={signIn.isPending}>Sign in</button>
    </form>
  );
}
