import { Empty } from '../components/Notices.jsx';
import { useTitle } from '../lib/title.js';

export default function NotFound() {
  useTitle('Page not found');
  return <Empty title="Nothing on this desk" to="/" action="Back to the shop">This page does not exist.</Empty>;
}
