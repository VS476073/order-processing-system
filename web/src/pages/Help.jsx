import { Link } from 'react-router';
import { DELIVERY, FREE_FROM } from '../lib/delivery.js';
import { money } from '../lib/format.js';
import { useTitle } from '../lib/title.js';

const QUESTIONS = [
  ['Is this a real store?', 'No. Deskmate is a demo that shows how an online store works inside. Nothing is sold, charged or delivered, so please do not enter real details.'],
  ['How long does delivery take?', `Standard delivery takes about ${DELIVERY.Standard.minutes} minutes and express about ${DELIVERY.Express.minutes} minutes. A demo courier picks up paid orders and delivers them, so you can watch every step.`],
  ['What does delivery cost?', `Standard delivery costs ${money(DELIVERY.Standard.fee(0))} and is free from ${money(FREE_FROM)}. Express delivery is always ${money(DELIVERY.Express.fee())}.`],
  ['Can I cancel?', 'Yes, until the courier picks up the order. The items go back in stock and the demo payment is refunded.'],
  ['What happens if I do not pay?', 'We hold your items for 15 minutes. After that the order is cancelled and other people can buy them.'],
  ['Something is sold out. Will it come back?', 'Yes. The stock is filled up automatically every few minutes.'],
  ['Who writes the reviews?', 'Only people whose order was delivered. The store has no invented reviews, which is why many products have none yet.'],
];

export default function Help() {
  useTitle('Delivery and cancelling');
  return (
    <div className="page reading">
      <h1>Delivery and cancelling</h1>
      <div className="questions">
        {QUESTIONS.map(([question, answer], index) => (
          <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>
        ))}
      </div>
      <p>Curious what happens after you press “Place order”? <Link to="/system" viewTransition>Watch it on the live system page.</Link></p>
    </div>
  );
}
