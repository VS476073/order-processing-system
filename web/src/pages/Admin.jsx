import { NavLink, Navigate, useParams } from 'react-router';
import AdminOrders from '../components/AdminOrders.jsx';
import AdminSales from '../components/AdminSales.jsx';
import AdminStock from '../components/AdminStock.jsx';
import { Loading } from '../components/Notices.jsx';
import SignInBox from '../components/SignInBox.jsx';
import { useAccount, useSignIn } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';

const VIEWS = {
  sales: { label: 'Sales', View: AdminSales },
  orders: { label: 'Orders', View: AdminOrders },
  stock: { label: 'Stock', View: AdminStock },
};

export default function Admin() {
  const { view = 'sales' } = useParams();
  const { data: account, isPending } = useAccount();
  const signIn = useSignIn();
  useTitle('Dashboard');

  if (isPending) return <Loading what="the dashboard" />;
  if (account?.role !== 'Admin' && account?.role !== 'Viewer') {
    return (
      <div className="page narrow">
        <section className="panel">
          <h1>Shop dashboard</h1>
          <p>Look at live sales, orders and stock as a demo admin. You can see everything except buyer details, and nothing can be changed.</p>
          {account && <p className="hint">This signs you out as {account.name}.{account.name === 'Guest' && ' Your guest orders cannot be opened again.'}</p>}
          {signIn.error && <p className="form-error" role="alert">{signIn.error.message}</p>}
          <button type="button" className="button large" disabled={signIn.isPending} onClick={() => signIn.mutate({ way: 'demo-admin' })}>
            Open the demo dashboard
          </button>
        </section>
        {!account && <SignInBox title="Or sign in" />}
      </div>
    );
  }

  if (!VIEWS[view]) return <Navigate to="/admin" replace />;
  const { View } = VIEWS[view];
  const canManage = account.role === 'Admin';

  return (
    <div className="page">
      <div className="admin-title">
        <h1>Dashboard</h1>
        <nav className="segments" aria-label="Dashboard">
          {Object.entries(VIEWS).map(([key, { label }]) => <NavLink key={key} to={`/admin/${key}`} className={key === view ? 'active' : ''}>{label}</NavLink>)}
        </nav>
      </div>
      {!canManage && <p className="hint">Demo admin: you can look at everything, but not change it.</p>}
      <View canManage={canManage} />
    </div>
  );
}
