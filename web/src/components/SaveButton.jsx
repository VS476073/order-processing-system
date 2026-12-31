import { useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';

export default function SaveButton({ product, className = '' }) {
  const { savedIds, toggleSaved } = useShop();
  const saved = savedIds.includes(product.id);
  return (
    <button type="button" className={`icon-button save ${className}`} aria-pressed={saved}
      aria-label={`Save ${product.name}`} onClick={() => toggleSaved(product.id)}>
      <Icon name="heart" size={21} filled={saved} />
    </button>
  );
}
