import { useState } from 'react';
import { useSignIn } from '../lib/queries.js';

/** Sign in, register or continue as a guest. Used on the account page and inside the checkout. */
export default function SignInBox({ title }) {
  const [isNew, setIsNew] = useState(false);
  const signIn = useSignIn();

  function handleSubmit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    signIn.mutate({ way: isNew ? 'register' : 'login', ...details });
  }

  return (
    <section className="panel sign-in">
      <h2>{title}</h2>
      <button type="button" className="button accent large" disabled={signIn.isPending} onClick={() => signIn.mutate({ way: 'guest' })}>
        Continue as guest
      </button>
      <p className="hint">One click, no details needed. Your orders stay in this browser for 7 days.</p>
      <div className="divider"><span>or use an account</span></div>

      <div className="segments" role="group" aria-label="Account">
        <button type="button" aria-pressed={!isNew} onClick={() => { setIsNew(false); signIn.reset(); }}>Sign in</button>
        <button type="button" aria-pressed={isNew} onClick={() => { setIsNew(true); signIn.reset(); }}>Create account</button>
      </div>

      <form onSubmit={handleSubmit}>
        {isNew && <label>Name<input name="name" autoComplete="name" maxLength={60} required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={200} required /></label>
        <label>Password
          <input name="password" type="password" minLength={isNew ? 8 : undefined} maxLength={100} required
            autoComplete={isNew ? 'new-password' : 'current-password'} />
        </label>
        {isNew && <p className="hint">This is a demo, so a made-up email is fine. Use a password you use nowhere else.</p>}
        {signIn.error && <p className="form-error" role="alert">{signIn.error.message}</p>}
        <button className="button large outline" disabled={signIn.isPending}>{isNew ? 'Create account' : 'Sign in'}</button>
      </form>
    </section>
  );
}
