import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import Icon from './Icons.jsx';

/** Shown while something loads. Free hosting puts idle services to sleep, so a long wait is explained. */
export function Loading({ what }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return <p className="notice" role="status">{slow ? 'The server is waking up. This can take up to a minute.' : `Loading ${what}…`}</p>;
}

export function ErrorNote({ error, onRetry }) {
  return (
    <div className="notice error" role="alert">
      <Icon name="alert" size={20} /><span>{error.message}</span>
      {onRetry && <button type="button" className="button small" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ icon = 'search', title, children, to, action }) {
  return (
    <div className="empty page">
      <span className="empty-icon"><Icon name={icon} size={34} /></span>
      <h1>{title}</h1>
      <p>{children}</p>
      <Link className="button" to={to} viewTransition>{action}</Link>
    </div>
  );
}
