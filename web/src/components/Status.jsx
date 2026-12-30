export const STATUS = {
  Pending: { label: 'Checking stock', tone: 'wait' },
  AwaitingPayment: { label: 'Ready to pay', tone: 'act' },
  Paid: { label: 'Paid', tone: 'good' },
  Shipped: { label: 'Shipped', tone: 'good' },
  Delivered: { label: 'Delivered', tone: 'good' },
  Rejected: { label: 'Not available', tone: 'bad' },
  Cancelled: { label: 'Cancelled', tone: 'off' },
};

export default function Status({ status }) {
  const { label, tone } = STATUS[status];
  return <span className={`status ${tone}`} key={status}>{label}</span>;
}
