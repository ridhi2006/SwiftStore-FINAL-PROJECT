import React from 'react';
import { api } from '../services/api.js';
import { state, target, placeName, cartCount, ROLE, label } from '../app/state.js';
import { action, placeholder } from '../components/ui.jsx';

export function Navbar() {
  const user = api.session();
  const own = user?.role === 'owner';
  const rider = user?.role === 'rider';

  return (<>
  <input

  id="global-search"

  placeholder="Search products or shops..."

  defaultValue={state.query}

/>

  <header className="site-header">
    <div className="header-inner container">
      <a href={"#" + (target(user))} className="logo">
        <span className="logo-mark">S<span className="logo-leaf">✦</span></span>
        <span>Swift<span className="logo-dark">Store</span><i>.</i></span>
      </a>

      {action(
        (<> 📍 <span><small>Delivering to</small><b>{placeName()}</b></span> ⌄ </>),
        'location','','location-trigger'
      )}

      {own || rider ? (<>
        <strong className="header-portal-label">
          {own ? '🏪 Shop owner dashboard' : '🛵 Rider dashboard'}
        </strong>
       </>) : (<>
        <form id="global-search-form" className="global-search">
          <span>⌕</span>
          <input id="global-search" placeholder="Search products, shops, Maggi, milk..." defaultValue={(state.query)} />
          <button type="submit">Search</button>
        </form>
       </>)}

      <div className="header-actions">
        <div className="account-menu-wrap">
          {action(
            (<> ♙ <span className="account-identity"><small>Account</small><b>{user?.name || 'Login / Sign up'}</b></span> ⌄ </>),
            'account','','account-trigger'
          )}

          {state.account ? (<>
            <div className="account-popover">
              <div className="account-popover-top">
                <b>{user?.name || 'Welcome!'}</b>
                <small>{ROLE[user?.role] || 'Select an account role'}</small>
              </div>

              {user ? (<>
                <a href={"#" + (target(user))}>My dashboard</a>
                <a href="#/account">Profile</a>
                {user.role === 'customer'
                  ? (<> <a href="#/orders">My orders</a> </>) : ''}
                {action('Logout','logout','','')}
               </>) : action('Login / Create account','auth','','')}
            </div>
           </>) : ''}
        </div>

        {!own && !rider ? action(
          (<> 🛒 <span className="cart-label">My Cart</span> <span className="cart-counter">{cartCount()}</span> </>),
          'cart','','cart-trigger'
        ) : ''}
      </div>
    </div>
  </header>

  <nav className="container ss-subnav">
    <a href="#/home">Explore shops</a>
    <a href="#/orders">My orders</a>
    <a href="#/owner">Shop owner</a>
    <a href="#/rider">Delivery partner</a>
  </nav> </>);
}

export function Footer() {
  return (<>
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <h3>SwiftStore<span className="green-dot">.</span></h3>
          <p>Your Favourite Shop, One Tap Away.</p>
        </div>
        <p>

  SwiftStore is a demo hyperlocal delivery platform for local shops and customers. It is not a production-ready service, and all data is for demonstration purposes only.

  <br />

  Shop and product data comes from the backend.
  

</p>
      </div>
    </footer>
   </>);
}
