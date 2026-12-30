import { MAX_QUANTITY } from '../lib/shop.jsx';
import Icon from './Icons.jsx';

export default function QuantityPicker({ value, onChange, min = 1, label }) {
  return (
    <div className="quantity" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" size={16} />
      </button>
      <output>{value}</output>
      <button type="button" aria-label="One more" disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
