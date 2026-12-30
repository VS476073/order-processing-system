import { Empty } from '../components/Notices.jsx';

export default function NotFound() {
  return <Empty title="Nothing on this desk" to="/" action="Back to the shop">This page does not exist.</Empty>;
}
