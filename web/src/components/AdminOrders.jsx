import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { itemCount, money, orderNumber, when } from '../lib/format.js';
import { useAccount, useAction } from '../lib/queries.js';
import { useTitle } from '../lib/title.js';
import { ErrorNote, Loading } from './Notices.jsx';
import Status, { STATUS } from './Status.jsx';

const PAGE_SIZE = 20;
const NEXT_STEP = { Paid: { path: 'ship', label: 'Ship' }, Shipped: { path: 'deliver', label: 'Mark delivered' } };
const CAN_CANCEL = ['AwaitingPayment', 'Paid'];

export default function AdminOrders() {
  useTitle('Orders');
  const canManage = useAccount().data?.role === 'Admin';
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'orders', status, page],
    queryFn: () => api(`/admin/orders?page=${page}${status && `&status=${status}`}`),
    placeholderData: keepPreviousData,
  });
  const move = useAction(({ id, path }) => api(`/admin/orders/${id}/${path}`, {}), ['admin', 'orders']);

  if (error && !data) return <ErrorNote error={error} onRetry={refetch} />;
  if (!data) return <Loading what="the orders" />;
  const pages = Math.max(Math.ceil(data.total / PAGE_SIZE), 1);

  return (
    <>
      <h1>Orders</h1>
      <div className="chips" role="group" aria-label="Status">
        {['', ...Object.keys(STATUS)].map((option) => (
          <button key={option} type="button" aria-pressed={status === option} onClick={() => { setStatus(option); setPage(1); }}>
            {option ? STATUS[option].label : 'All'}
          </button>
        ))}
      </div>
      {canManage && <p className="hint">The courier ships and delivers paid orders by itself after a few minutes. You can be faster.</p>}
      {move.error && <ErrorNote error={move.error} />}

      <ul className={isPlaceholderData ? 'panel admin-list loading' : 'panel admin-list'}>
        {data.orders.length === 0 && <li>No orders with this status.</li>}
        {data.orders.map((order) => {
          const next = NEXT_STEP[order.status];
          return (
            <li key={order.id} className="admin-order">
              <span><strong>{orderNumber(order.id)}</strong><small>{when(order.createdAt)}</small></span>
              <span>{order.customerName}<small>{[order.city, itemCount(order), order.delivery === 'Express' && 'Express'].filter(Boolean).join(', ')}</small></span>
              <Status status={order.status} />
              <b>{order.total > 0 && money(order.total)}</b>
              <span className="row-actions">
                {order.isSample ? <small>Sample</small> : (
                  <>
                    <Link to={`/admin/messages/${order.id}`} className="button small outline">Messages</Link>
                    {canManage && next && <button type="button" className="button small" disabled={move.isPending} onClick={() => move.mutate({ id: order.id, path: next.path })}>{next.label}</button>}
                    {canManage && CAN_CANCEL.includes(order.status) && <button type="button" className="button small outline" disabled={move.isPending} onClick={() => move.mutate({ id: order.id, path: 'cancel' })}>Cancel</button>}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="pager">
        <button type="button" className="button small outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button>
        <span>Page {page} of {pages}</span>
        <button type="button" className="button small outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older</button>
      </div>
    </>
  );
}
