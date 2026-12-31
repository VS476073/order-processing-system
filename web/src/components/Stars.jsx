import Icon from './Icons.jsx';

export default function Stars({ value, size = 16 }) {
  return (
    <span className="stars" role="img" aria-label={`${value.toFixed(1)} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => <Icon key={star} name="star" size={size} filled={value >= star - 0.5} />)}
    </span>
  );
}
