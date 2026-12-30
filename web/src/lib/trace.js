const QUEUE_TEXT = {
  'order-placed': { from: 'api', to: 'stock', what: 'the order' },
  'stock-result': { from: 'stock', to: 'api', what: 'the stock result' },
  'order-cancelled': { from: 'api', to: 'stock', what: 'the cancelled order' },
};
const SERVICE = { api: 'Order API', stock: 'Stock service' };

const HANDLED_TEXT = {
  'order-placed': 'Stock service checked and reserved the items in one transaction',
  'stock-result': 'Order API stored the result and told your browser',
  'order-cancelled': 'Stock service put the items back',
};

/**
 * Turns the two services' own records into one list of steps in the order they happened.
 * It follows each message in turn, so small differences between the servers' clocks do not matter.
 */
export function buildSteps(apiTrace, stockTrace) {
  const sent = [...(apiTrace?.sent ?? []), ...(stockTrace?.sent ?? [])]
    .filter((message) => QUEUE_TEXT[message.queue])
    .sort((a, b) => new Date(a.queuedAt) - new Date(b.queuedAt));
  const attempts = [...(apiTrace?.received ?? []), ...(stockTrace?.received ?? [])];

  return sent.flatMap((message) => {
    const { from, to, what } = QUEUE_TEXT[message.queue];
    const queue = from === 'api' ? 'outgoing' : 'returning';
    const steps = [{
      place: from, tone: 'plain', at: message.queuedAt,
      title: `${SERVICE[from]} saved ${what}`,
      text: `The message "${message.queue}" was stored in the same transaction, so it cannot be lost.`,
    }];

    if (message.sentAt) {
      steps.push({
        place: queue, tone: 'plain', at: message.sentAt,
        title: `RabbitMQ has the message`,
        text: `It waits in the queue "${message.queue}" until the ${SERVICE[to]} takes it.`,
      });
    }

    for (const attempt of attempts.filter((candidate) => candidate.messageId === message.messageId)) {
      const time = { at: attempt.finishedAt, took: new Date(attempt.finishedAt) - new Date(attempt.startedAt) };
      if (attempt.outcome === 'Handled') {
        steps.push({ ...time, place: to, tone: 'good', title: HANDLED_TEXT[message.queue],
          text: attempt.attempt > 1 ? `Attempt ${attempt.attempt} worked. The earlier crashes changed nothing.` : 'It worked on the first attempt.' });
      } else if (attempt.outcome === 'Duplicate') {
        steps.push({ ...time, place: to, tone: 'wait', title: 'The second copy was skipped',
          text: 'This message id was already handled, so the stock was not reduced twice.' });
      } else if (attempt.outcome === 'Failed') {
        steps.push({ ...time, place: to, tone: 'bad', title: `Attempt ${attempt.attempt} of 5 crashed`,
          text: `${attempt.error}. Its database changes were rolled back.` });
        steps.push({ place: 'retry', tone: 'wait', at: attempt.finishedAt, title: 'Waiting in the retry queue',
          text: 'RabbitMQ gives the message back after 2 seconds.' });
      } else {
        steps.push({ ...time, place: to, tone: 'bad', title: `Attempt ${attempt.attempt} of 5 crashed`,
          text: `${attempt.error}. There are no more attempts.` });
        steps.push({ place: 'dead', tone: 'bad', at: attempt.finishedAt, title: 'Moved to the dead-letter queue',
          text: 'A person can look at the message there. The order gets an answer, so it does not wait forever.' });
      }
    }
    return steps;
  });
}
