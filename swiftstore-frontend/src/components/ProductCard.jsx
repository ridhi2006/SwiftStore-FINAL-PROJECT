import React from 'react';
import { label, rupees } from '../app/state.js';
import { img, action } from '../components/ui.jsx';

export function ProductCard({ p, qty }) {
  const saving = Math.round(100*(p.mrp-p.price)/p.mrp);

  return (<>
    <article className="product-card ss-product" data-search={((p.name+' '+p.category).toLowerCase())} data-category={(p.category)}>
      <div className="product-image">
        {img(p.image,p.name,'product-photo',p.emoji)}
        <span className="discount-label">{saving}% OFF</span>
      </div>

      <div className="product-info">
        <span className="product-category">
          {p.category} • {p.unit}
        </span>

        <h3>{p.name}</h3>

        <div className="product-pricing">
          <strong>{rupees(p.price)}</strong>
          <del>{rupees(p.mrp)}</del>
        </div>

        <div className="product-add-row">
          <small>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</small>

          <div className="qty-counter">
            {action('−','qty',
              { 'data-shop': p.shopId, 'data-product': p.id, 'data-delta': "-1" },
              '')}

            {qty}

            {action('+','qty',
              { 'data-shop': p.shopId, 'data-product': p.id, 'data-delta': "1", disabled: p.stock <= qty },
              '')}
          </div>
        </div>
      </div>
    </article>
   </>);
}
