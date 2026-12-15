import React from 'react';
import { api } from '../../services/api.js';
import { cartCount, rupees } from '../../app/state.js';
import { img, action, placeholder, priceInfo } from '../../components/ui.jsx';

export async function cartPanel() {
  const c = await api.getCartDetails();

  return (<>
    <div className="overlay drawer-overlay" data-act="dismiss">
      <aside className="cart-drawer" role="dialog" aria-modal="true">
        <div className="drawer-header">
          <h2>🛒 My Cart ({cartCount()})</h2>
          {action('×','dismiss','','dialog-close')}
        </div>

        {c.items.length ? (<>
          <div className="drawer-shop">
            Shopping only from <b>{c.shop.name}</b>
          </div>

          <div className="drawer-items">
            {c.items.map(p=>(<React.Fragment key={p.id}>
              <div className="drawer-item">
                <div className="drawer-thumb">
                  {img(p.image,p.name,'thumb-photo',p.emoji)}
                </div>

                <div className="drawer-item-body">
                  <b>{p.name}</b>
                  <small>{p.unit} • {rupees(p.price)}</small>
                </div>

                <div className="qty-counter">
                  {action('−','qty',
                    { 'data-shop': p.shopId, 'data-product': p.id, 'data-delta': "-1" },'')}
                  {p.qty}
                  {action('+','qty',
                    { 'data-shop': p.shopId, 'data-product': p.id, 'data-delta': "1" },'')}
                </div>
              </div>
             </React.Fragment>))}
          </div>

          <div className="drawer-footer">
            {priceInfo(c.subtotal)}
            <a className="btn btn-primary btn-wide" href="#/checkout">
              Proceed to checkout →
            </a>
          </div>
         </>) : placeholder(
          'Your cart is empty',
          'Browse products and add your first item.'
        )}
      </aside>
    </div>
   </>);
}
