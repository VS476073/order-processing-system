import { Link } from 'react-router';
import SignInBox from '../components/SignInBox.jsx';
import { useAccount, useSignIn } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';

const ABOUT = {
  Customer: 'You can order, pay with demo money and cancel your own orders.',
  Admin: 'You can manage every order, the prices and the stock.',
  Viewer: 'You can look at everything in the dashboard, but not change it.',
};

export default function Account() {
  useTitle('Account');
  const { data: account } = useAccount();
  const signOut = useSignIn();

  return (
    <div className="page narrow">
      {account ? (
        <section className="panel">
          <h1>Hello, {account.name}</h1>
          <p>{ABOUT[account.role]}</p>
          <div className="buy-row">
            {account.role === 'Viewer'
              ? <Link className="button" to="/admin" viewTransition>Open the dashboard</Link>
              : <Link className="button" to="/orders" viewTransition>Your orders</Link>}
            <button type="button" className="button outline" onClick={() => signOut.mutate({ way: 'logout' })}>Sign out</button>
          </div>
          {account.name === 'Guest' && <p className="hint">You are a guest. After you sign out, these orders cannot be opened again.</p>}
        </section>
      ) : (
        <SignInBox title="Sign in" />
      )}
    </div>
  );
}
