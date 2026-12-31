import { limitOf } from '../lib/shop.jsx';
import Icon from './Icons.jsx';

export default function QuantityPicker({ product, value, onChange, min = 1 }) {
  return (
    <div className="quantity" role="group" aria-label={`Quantity of ${product.name}`}>
      <button type="button" aria-label="One less" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" size={16} />
      </button>
      <output>{value}</output>
      <button type="button" aria-label="One more" disabled={value >= limitOf(product)} onClick={() => onChange(value + 1)}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
