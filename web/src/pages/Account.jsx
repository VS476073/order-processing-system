import { Link } from 'react-router';
import SignInBox from '../components/SignInBox.jsx';
import { useAccount, useSignIn } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';

export default function Account() {
  useTitle('Account');
  const { data: account } = useAccount();
  const signOut = useSignIn();

  return (
    <div className="page narrow">
      {account ? (
        <section className="panel">
          <h1>Hello, {account.name}</h1>
          <p>Follow your orders, print an invoice or order something again.</p>
          <div className="buy-row">
            <Link className="button" to="/orders" viewTransition>Your orders</Link>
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
