import { detailsOf } from '../lib/catalogue.js';
import Icon from './Icons.jsx';

export const VIEWS = [1, 2, 3];
const source = (id, view, width) => `/products/${id}-${view}-${width}.webp`;

/**
 * A picture of a product, rendered in 3D by tools/product-pictures. `sizes` tells the browser how
 * wide it is shown, so a phone does not load the large file. Products that an admin added have none.
 */
export default function ProductPicture({ id, name = '', view = 1, sizes = '25vw', eager = false, style }) {
  if (!detailsOf(id)) return <span className="no-picture" style={style}><Icon name="box" size={40} /></span>;
  return (
    <img className="product-picture" alt={name} width="900" height="900" sizes={sizes} style={style}
      src={source(id, view, 360)} srcSet={`${source(id, view, 360)} 360w, ${source(id, view, 900)} 900w`}
      loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
  );
}
