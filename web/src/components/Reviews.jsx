import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api.js';
import { day, plural } from '../lib/format.js';
import { useAccount, useAction, useReviews } from '../lib/queries.js';
import { useShop } from '../lib/shop.jsx';
import Icon from './Icons.jsx';
import Stars from './Stars.jsx';

const RATING_WORDS = ['', 'Bad', 'Not great', 'Okay', 'Good', 'Excellent'];

/** Only somebody whose order was delivered can write one. The server checks it again. */
export default function Reviews({ product }) {
  const { data } = useReviews(product.id);
  const { data: account } = useAccount();
  const [writing, setWriting] = useState(false);
  const remove = useAction((id) => api(`/reviews/${id}/remove`, {}), ['reviews']);
  const reviews = data?.reviews ?? [];
  const mine = reviews.find((review) => review.isMine);
  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;

  return (
    <section id="reviews" className="reviews">
      <header>
        <h2>Reviews</h2>
        {reviews.length > 0 && <p className="review-average"><b>{average.toFixed(1)}</b><Stars value={average} size={20} />{plural(reviews.length, 'review')}</p>}
        {data?.canReview && !writing && (
          <button type="button" className="button outline" onClick={() => setWriting(true)}>{mine ? 'Change your review' : 'Write a review'}</button>
        )}
      </header>

      {writing && <ReviewForm product={product} mine={mine} onDone={() => setWriting(false)} />}

      {data && reviews.length === 0 && !writing && (
        <p className="muted">
          {data.canReview ? 'Nobody has reviewed this yet. You received it, so you can be the first.'
            : <>Nobody has reviewed this yet. Buyers can write a review once <Link to="/orders" viewTransition>their order</Link> is delivered.</>}
        </p>
      )}

      <ul>
        {reviews.map((review) => (
          <li key={review.id}>
            <Stars value={review.rating} />
            <p>{review.text}</p>
            <small>{review.isMine ? 'You' : review.buyerName}, bought here, {day(review.createdAt)}</small>
            {account?.role === 'Admin' && <button type="button" className="link" disabled={remove.isPending} onClick={() => remove.mutate(review.id)}>Remove</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReviewForm({ product, mine, onDone }) {
  const { say } = useShop();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const save = useAction((review) => api(`/reviews/${product.id}`, review), ['reviews']);

  function handleSubmit(event) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get('text');
    save.mutate({ rating, text }, { onSuccess: () => { onDone(); say('Thank you, your review is online'); } });
  }

  return (
    <form className="panel review-form" onSubmit={handleSubmit}>
      <fieldset>
        <legend>How do you like the {product.name.toLowerCase()}?</legend>
        <span className="star-input">
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} className={star <= rating ? 'on' : ''}>
              <input type="radio" name="rating" value={star} required checked={rating === star} onChange={() => setRating(star)} aria-label={`${star} of 5 stars`} />
              <Icon name="star" size={32} filled={star <= rating} />
            </label>
          ))}
          <b>{RATING_WORDS[rating]}</b>
        </span>
      </fieldset>
      <label>Your review
        <textarea name="text" rows={4} minLength={10} maxLength={600} required defaultValue={mine?.text}
          placeholder="What do you use it for, and what surprised you?" />
      </label>
      <p className="hint">Everyone can read this, with your first name.</p>
      {save.error && <p className="form-error" role="alert">{save.error.message}</p>}
      <div className="buy-row">
        <button className="button" disabled={save.isPending}>Publish review</button>
        <button type="button" className="button outline" onClick={onDone}>Not now</button>
      </div>
    </form>
  );
}
