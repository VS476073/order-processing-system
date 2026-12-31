import { useEffect, useState } from 'react';

// The same map in two shapes: side by side on a wide screen, top to bottom on a phone.
const WIDE = {
  box: '0 10 960 352',
  api: [150, 215], stock: [810, 215], outgoing: [480, 105], returning: [480, 325], retry: [700, 60], dead: [890, 60],
  pipes: ['M245 180 C320 105 360 105 480 105 S640 105 715 180', 'M715 250 C640 325 600 325 480 325 S320 325 245 250'],
  sides: ['M770 160 C750 120 730 100 712 84', 'M850 160 C870 120 880 100 886 86'],
};
const TALL = {
  box: '0 0 380 560',
  api: [190, 80], stock: [190, 390], outgoing: [70, 235], returning: [310, 235], retry: [90, 520], dead: [290, 520],
  pipes: ['M120 135 C70 170 70 190 70 235 S70 300 120 335', 'M260 335 C310 300 310 280 310 235 S310 170 260 135'],
  sides: ['M150 445 C130 470 110 485 100 498', 'M230 445 C250 470 270 485 280 498'],
};

function useNarrow() {
  const query = '(max-width: 760px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return narrow;
}

function Service({ at: [x, y], name, database, active, tone }) {
  return (
    <g transform={`translate(${x} ${y})`} className={active ? `node active ${tone}` : 'node'}>
      <rect x="-95" y="-55" width="190" height="110" rx="20" />
      <text y="-10" className="node-name">{name}</text>
      <g transform="translate(0 24)">
        <path className="db" d="M-62 -9 V8 Q-62 13 -54 13 T-46 8 V-9" /><ellipse className="db" cx="-54" cy="-9" rx="8" ry="4" />
        <text x="12" y="6" className="node-small">{database}</text>
      </g>
    </g>
  );
}

function Queue({ at: [x, y], name, active, tone, side }) {
  return (
    <g transform={`translate(${x} ${y})`} className={`queue ${side ? 'side' : ''} ${active ? `active ${tone}` : ''}`}>
      <rect x="-60" y="-19" width="120" height="38" rx="12" />
      <text y="5">{name}</text>
    </g>
  );
}

/** Where the message is right now. */
export default function FlowMap({ step }) {
  const map = useNarrow() ? TALL : WIDE;
  const place = step?.place;
  const tone = step?.tone ?? 'plain';
  const [x, y] = place ? map[place] : map.api;
  // On a service or queue the message sits at the top edge, so it does not cover the name.
  const lift = place === 'api' || place === 'stock' ? 55 : 30;

  return (
    <svg className="flow-map" viewBox={map.box} role="img" aria-label={step ? step.title : 'Order API, RabbitMQ queues and Stock service'}>
      {map.pipes.map((path) => <path key={path} d={path} className="pipe" />)}
      {map.sides.map((path) => <path key={path} d={path} className="pipe side" />)}
      <Service at={map.api} name="Order API" database="orders database" active={place === 'api'} tone={tone} />
      <Service at={map.stock} name="Stock service" database="stock database" active={place === 'stock'} tone={tone} />
      <Queue at={map.outgoing} name="order queue" active={place === 'outgoing'} tone={tone} />
      <Queue at={map.returning} name="result queue" active={place === 'returning'} tone={tone} />
      <Queue at={map.retry} name="retry queue" active={place === 'retry'} tone={tone} side />
      <Queue at={map.dead} name="dead letters" active={place === 'dead'} tone={tone} side />
      {step && (
        <g className={`packet ${tone}`} style={{ transform: `translate(${x}px, ${y - lift}px)` }}>
          <circle r="15" />
          <path d="M-7 -5 H7 V5 H-7Z M-7 -5 L0 1 7 -5" />
        </g>
      )}
    </svg>
  );
}
