import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { money } from '../lib/format.js';
import { useShop } from '../lib/shop.jsx';
import { artShapes } from './ProductArt.jsx';
import Icon from './Icons.jsx';

const WIDTH = 1240;
const HEIGHT = 500;

// x is the middle of the item, y is the line it stands on. Later items are drawn in front.
const ITEMS = [
  { id: 'lamp', x: 262, y: 338, size: 262 },
  { id: 'monitor', x: 560, y: 340, size: 296 },
  { id: 'webcam', x: 560, y: 116, size: 62 },
  { id: 'speakers', x: 800, y: 340, size: 152 },
  { id: 'plant', x: 918, y: 336, size: 168 },
  { id: 'headphones', x: 372, y: 362, size: 104 },
  { id: 'keyboard', x: 560, y: 384, size: 196 },
  { id: 'mouse', x: 706, y: 382, size: 66 },
  { id: 'mug', x: 806, y: 388, size: 88 },
  { id: 'chair', x: 1112, y: 482, size: 330 },
];

/** The front page picture. Everything on the desk can be bought, and the lamp switches dark mode. */
export default function DeskScene({ products }) {
  const { add, dark, toggleTheme } = useShop();
  const [openId, setOpenId] = useState(null);
  const scroller = useRef(null);
  const open = products.find((product) => product.id === openId);

  // On a phone the desk is wider than the screen, so start in the middle of it.
  useEffect(() => {
    const element = scroller.current;
    element.scrollLeft = (element.scrollWidth - element.clientWidth) * 0.42;
  }, []);

  return (
    <div className="scene-scroll" ref={scroller}>
      <div className="scene">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <g className="window">
            <rect x="930" y="18" width="210" height="170" rx="14" className="frame" />
            <rect x="942" y="30" width="186" height="146" rx="6" className="sky" />
            <circle cx="1078" cy="76" r="24" className="sun" />
            <path d="M942 146 Q986 112 1030 138 T1128 126 V170 Q1128 176 1122 176 H948 Q942 176 942 170Z" className="hill" />
            <path d="M1035 30 V176" className="bar" />
          </g>
          <rect x="0" y="446" width={WIDTH} height="54" className="floor" />
          <g>
            <path d="M176 392 H196 V478 H176Z M944 392 H964 V478 H944Z" className="leg" />
            <path d="M150 474 H222 V484 H150Z M918 474 H990 V484 H918Z" className="leg" />
            <path d="M164 316 H976 L1008 394 H132Z" className="desk-top" />
            <path d="M132 394 H1008 V407 Q1008 412 1003 412 H137 Q132 412 132 407Z" className="desk-edge" />
          </g>
          {ITEMS.map(({ id, x, y, size }) => (
            <g key={id} className={openId === id ? 'item open' : 'item'}>
              <ellipse cx={x} cy={y - 1} rx={size * 0.36} ry={size * 0.03} className="shadow" opacity={id === 'webcam' ? 0 : 1} />
              <svg x={x - size / 2} y={y - size * 0.9} width={size} height={size} viewBox="0 0 200 200" overflow="visible">
                {artShapes(id)}
              </svg>
            </g>
          ))}
        </svg>

        {ITEMS.map(({ id, x, y, size }) => {
          const product = products.find((candidate) => candidate.id === id);
          return product && (
            <button key={id} type="button" className="spot" aria-expanded={openId === id}
              aria-label={`${product.name}, ${money(product.price)}`}
              style={{ left: `${(x / WIDTH) * 100}%`, top: `${((y - size * 0.45) / HEIGHT) * 100}%` }}
              onClick={() => setOpenId(openId === id ? null : id)}>
              <span />
            </button>
          );
        })}

        <button type="button" className="lamp-switch" onClick={toggleTheme}>
          <Icon name={dark ? 'sun' : 'moon'} size={16} />{dark ? 'Lamp off' : 'Lamp on'}
        </button>

        {open && (() => {
          const { x, y, size } = ITEMS.find((item) => item.id === openId);
          return (
            <div className="spot-card" key={openId}
              style={{ left: `${(x / WIDTH) * 100}%`, top: `${Math.max(((y - size * 0.45) / HEIGHT) * 100, 30)}%` }}>
              <Link to={`/product/${open.id}`} viewTransition>{open.name}</Link>
              <div>
                <b>{money(open.price)}</b>
                <button type="button" className="button small" disabled={open.available === 0}
                  onClick={() => { add(open); setOpenId(null); }}>
                  {open.available === 0 ? 'Sold out' : 'Add'}
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
