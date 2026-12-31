import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import FlowMap from '../components/FlowMap.jsx';
import Icon from '../components/Icons.jsx';
import { Empty, ErrorNote } from '../components/Notices.jsx';
import { api } from '../lib/api.js';
import { orderNumber } from '../lib/format.js';
import { canShop, useAccount, useAction, useOrder, useSignIn } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import { useTitle } from '../lib/title.js';
import { buildSteps } from '../lib/trace.js';

const SCENARIOS = [
  { id: 'Normal', title: 'Everything works', text: 'One message out, one answer back.' },
  { id: 'CrashTwice', title: 'The Stock service crashes twice', text: 'The message is tried again until it works.' },
  { id: 'DuplicateMessage', title: 'The message arrives twice', text: 'The second copy must not take stock again.' },
  { id: 'CrashAlways', title: 'It crashes every time', text: 'After 5 attempts the message is set aside. Takes about 10 seconds.' },
];

const STEP_TIME = 900;
const clock = (date) => new Date(date).toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });

/** The messages of one order, joined from both services. Asks again until nothing is on its way. */
function useTrace(id) {
  const { data: order, error: orderError } = useOrder(id);
  const busy = !order || order.status === 'Pending';
  const refetchInterval = busy ? 700 : 5000;
  const orderPart = useQuery({ queryKey: ['orders', id, 'trace'], queryFn: () => api(`/orders/${id}/trace`), enabled: Boolean(order), refetchInterval });
  const stockPart = useQuery({ queryKey: ['orders', id, 'stock-trace'], queryFn: () => api(`/stock/trace/${id}`), enabled: Boolean(order), refetchInterval });
  const steps = useMemo(() => buildSteps(orderPart.data, stockPart.data), [orderPart.data, stockPart.data]);
  return { order, steps, busy, error: orderError ?? orderPart.error ?? stockPart.error };
}

export default function System() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: account } = useAccount();
  const signIn = useSignIn();
  const { say } = useShop();
  useTitle('Live system');
  const isDemoAdmin = account?.role === 'Viewer';

  const run = useAction(async (scenario) => {
    if (!canShop(account)) {
      await signIn.mutateAsync({ way: 'guest' });
      if (isDemoAdmin) say('You are a guest now, because the demo admin cannot order');
    }
    return api('/orders', { customerName: 'Live system test', address: 'Sent from the live system page', city: 'Demo', pinCode: '302001', items: [{ productId: 'mug', quantity: 1 }], scenario });
  }, ['orders']);

  return (
    <div className="page system">
      <div className="system-intro">
        <h1>Watch an order move</h1>
        <p>This store is two services that never call each other. They only send messages through RabbitMQ. Send a real order below, break something on purpose, and see what happens.</p>
      </div>

      {isDemoAdmin && <p className="hint">You are signed in as the demo admin, who cannot order. Starting a test signs you in as a guest instead.</p>}

      <div className="scenarios">
        {SCENARIOS.map((scenario) => (
          <button key={scenario.id} type="button" disabled={run.isPending}
            onClick={() => run.mutate(scenario.id, { onSuccess: (order) => navigate(`/system/${order.id}`) })}>
            <strong>{scenario.title}</strong><span>{scenario.text}</span>
          </button>
        ))}
      </div>
      {run.error && <ErrorNote error={run.error} />}

      {/* The key starts the animation again for each order. */}
      <Playback key={id ?? 'none'} id={id} />
    </div>
  );
}

function Playback({ id }) {
  const { order, steps, busy, error } = useTrace(id);
  const [shown, setShown] = useState(0);
  const section = useRef(null);

  // On a phone the map is below the buttons, so bring it into view.
  useEffect(() => {
    if (id) section.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [id]);

  // The real thing takes milliseconds, so the steps are played back slowly enough to follow.
  useEffect(() => {
    if (shown >= steps.length) return undefined;
    const timer = setTimeout(() => setShown(shown + 1), shown === 0 ? 100 : STEP_TIME);
    return () => clearTimeout(timer);
  }, [shown, steps.length]);

  if (id && !order && [401, 404].includes(error?.status)) {
    return <Empty icon="flow" title="Order not found" to="/system" action="Start a new test">You can only follow orders of your own account. Choose a test above to send a new one.</Empty>;
  }

  const finished = shown > 0 && shown >= steps.length && !busy;

  return (
    <section className="playback">
      <div className="panel map-panel" ref={section}>
        <FlowMap step={steps[shown - 1]} />
        <div className="map-bar">
          <span>{!id ? 'Choose a test above to start' : finished ? `Order ${orderNumber(id)} is finished here` : `Following order ${orderNumber(id)}`}</span>
          {finished && <button type="button" className="button small outline" onClick={() => setShown(0)}>Play again</button>}
          {finished && order && <Link className="button small" to={`/orders/${id}`} viewTransition>Open order</Link>}
        </div>
      </div>
      {error && <ErrorNote error={error} />}
      {shown > 0 && (
        <ol className="step-log" aria-live="polite">
          {steps.slice(0, shown).map((step, index) => (
            <li key={index} className={step.tone}>
              <i><Icon name={{ good: 'check', bad: 'close', wait: 'arrow', plain: 'arrow' }[step.tone]} size={14} /></i>
              <div><strong>{step.title}</strong><p>{step.text}</p></div>
              <time>{clock(step.at)}{step.took > 0 && <small>{step.took} ms</small>}</time>
            </li>
          )).reverse()}
        </ol>
      )}
    </section>
  );
}
