import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useProducts } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';
import { ProductBars, SalesChart } from './Charts.jsx';
import { ErrorNote, Loading } from './Notices.jsx';

export default function AdminSales() {
  useTitle('Sales');
  const [days, setDays] = useState(30);
  const [asTable, setAsTable] = useState(false);
  const { products } = useProducts();
  // The old numbers stay on screen, slightly faded, while another period loads.
  const { data: sales, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'sales', days],
    queryFn: () => api(`/admin/sales?days=${days}`),
    placeholderData: keepPreviousData,
  });

  if (error && !sales) return <ErrorNote error={error} onRetry={refetch} />;
  if (!sales) return <Loading what="the sales" />;

  const change = sales.previousRevenue > 0 ? Math.round((sales.revenue / sales.previousRevenue - 1) * 100) : null;
  const low = products.filter((product) => product.available <= 5).length;

  return (
    <>
      <h1>Sales</h1>
      <div className="segments period" role="group" aria-label="Period">
        {[7, 30, 60].map((option) => (
          <button key={option} type="button" aria-pressed={days === option} onClick={() => setDays(option)}>{option} days</button>
        ))}
      </div>

      <div className={isPlaceholderData ? 'admin-sales loading' : 'admin-sales'}>
        <section className="panel sales-panel">
          <div className="sales-head">
            <div>
              <h2>Revenue</h2>
              <p className="figure">{money(sales.revenue)}</p>
              {change !== null && (
                <p className={change < 0 ? 'change down' : 'change'}>
                  {change < 0 ? '▼' : '▲'} {Math.abs(change)}% compared with the {days} days before
                </p>
              )}
            </div>
            <button type="button" className="link" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</button>
          </div>
          {asTable ? <SalesTable days={sales.days} /> : <SalesChart days={sales.days} />}
        </section>

        <section className="panel">
          <h2>Best sellers</h2>
          <ProductBars products={sales.topProducts} />
        </section>

        <dl className="panel facts">
          <div><dt>Paid orders</dt><dd>{sales.paidOrders}</dd></div>
          <div><dt>Average order</dt><dd>{money(sales.paidOrders ? sales.revenue / sales.paidOrders : 0)}</dd></div>
          <div><dt><Link to="/admin/orders">Waiting to ship</Link></dt><dd>{sales.toShip}</dd></div>
          <div><dt><Link to="/admin/stock">Low stock</Link></dt><dd>{low}</dd></div>
        </dl>
      </div>
      <p className="hint">Includes sample orders, so the charts have data. New payments appear here at once.</p>
    </>
  );
}

function SalesTable({ days }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Revenue for each day">
      <table>
        <thead><tr><th>Day</th><th>Paid orders</th><th>Revenue</th></tr></thead>
        <tbody>
          {[...days].reverse().map((day) => (
            <tr key={day.day}><td>{new Date(`${day.day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td><td>{day.orders}</td><td>{money(day.revenue)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
