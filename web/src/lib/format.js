const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const money = (amount) => rupees.format(amount);
export const when = (date) => dateTime.format(new Date(date));
export const orderNumber = (id) => `#${id.slice(0, 8).toUpperCase()}`;
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
