import { useEffect, useRef, useState } from 'react';
import { money } from '../lib/format.js';

const LEFT = 52;
const BOTTOM = 28;
const TOP = 10;

const dayText = (day, options = { day: 'numeric', month: 'short' }) =>
  new Date(`${day}T00:00`).toLocaleDateString('en-IN', options);
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

/** Rounds the axis up to a friendly number: 1, 2, 2.5 or 5 times a power of ten for each of 4 steps. */
function niceStep(highest) {
  const rough = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((step) => step >= rough);
}

function useWidth() {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return [box, width];
}

/** Revenue for each day. Point, touch or use the arrow keys to read one day. */
export function SalesChart({ days }) {
  const [box, width] = useWidth();
  const [active, setActive] = useState(null);

  const HEIGHT = width > 560 ? 370 : 260;
  const step = niceStep(Math.max(...days.map((day) => day.revenue)));
  const slot = Math.max((width - LEFT) / days.length, 0);
  const plot = HEIGHT - TOP - BOTTOM;
  const y = (value) => TOP + plot - (value / (step * 4)) * plot;
  const barWidth = Math.min(Math.max(slot - 2, 1), 24);
  const labelEvery = Math.ceil(days.length / Math.max(Math.floor((width - LEFT) / 72), 1));
  const day = days[active];

  function pick(event) {
    const x = event.clientX - box.current.getBoundingClientRect().left - LEFT;
    setActive(Math.min(Math.max(Math.floor(x / slot), 0), days.length - 1));
  }

  function handleKey(event) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive(Math.min(Math.max((active ?? days.length - 1) + move, 0), days.length - 1));
  }

  return (
    <div className="chart" ref={box} tabIndex={0} role="group" aria-label="Revenue for each day. Use the arrow keys to read a day."
      onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setActive(null)}
      onKeyDown={handleKey} onBlur={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((line) => (
            <g key={line}>
              <path d={`M${LEFT} ${y(line * step)} H${width}`} className={line === 0 ? 'axis' : 'gridline'} />
              <text x={LEFT - 10} y={y(line * step) + 4} textAnchor="end">{compact.format(line * step)}</text>
            </g>
          ))}
          {days.map(({ day: date, revenue }, index) => {
            const x = LEFT + index * slot + (slot - barWidth) / 2;
            const height = HEIGHT - BOTTOM - y(revenue);
            const round = Math.min(4, barWidth / 2, height);
            return (
              <g key={date}>
                {revenue > 0 && (
                  <path className={active === null || active === index ? 'bar' : 'bar faded'}
                    d={`M${x} ${HEIGHT - BOTTOM} V${y(revenue) + round} q0 ${-round} ${round} ${-round} h${barWidth - 2 * round} q${round} 0 ${round} ${round} V${HEIGHT - BOTTOM}Z`} />
                )}
                {(days.length - 1 - index) % labelEvery === 0 && (
                  <text x={Math.min(x + barWidth / 2, width - 20)} y={HEIGHT - 8} textAnchor="middle">{dayText(date)}</text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {day && (
        <div className="tooltip" role="status"
          style={{ left: Math.min(Math.max(LEFT + (active + 0.5) * slot, 84), width - 84)}}>
          <b>{money(day.revenue)}</b>
          <span>{dayText(day.day, { weekday: 'short', day: 'numeric', month: 'short' })}, {day.orders} paid</span>
        </div>
      )}
    </div>
  );
}

/** One bar for each product. The numbers are written next to the names, so no axis is needed. */
export function ProductBars({ products }) {
  const highest = Math.max(...products.map((product) => product.revenue), 1);
  return (
    <ul className="bars">
      {products.map((product) => (
        <li key={product.name}>
          <span>{product.name}</span><b>{money(product.revenue)}</b>
          <i style={{ width: `${(product.revenue / highest) * 100}%` }} />
          <small>{product.units} sold</small>
        </li>
      ))}
    </ul>
  );
}
