import React from 'react';
import { registerClickEvents } from './clickEvents.js';
import { registerSearchEvents } from './searchEvents.js';
import { registerFormEvents } from './formEvents.js';
import { registerValidationEvents } from './validationEvents.js';
import { registerNavigationEvents } from './navigationEvents.js';
import { api } from '../services/api.js';
import { locationService } from '../services/location-service.js';
import { state, target, path } from './state.js';
import { placeholder } from '../components/ui.jsx';
import { paint } from './reactRoots.jsx';
import { home } from '../pages/HomePage.jsx';
import { shopPage } from '../pages/ShopPage.jsx';
import { checkout } from '../pages/CheckoutPage.jsx';
import { ordersPage } from '../pages/OrdersPage.jsx';
import { tracking } from '../pages/TrackingPage.jsx';
import { ownerPage } from '../pages/OwnerPage.jsx';
import { riderPage } from '../pages/RiderPage.jsx';
import { accountPage } from '../pages/AccountPage.jsx';
import { authModal } from '../features/auth/AuthDialog.jsx';
import { locationModal } from '../features/location/LocationDialog.jsx';
import { showAddressConfirmation } from '../features/location/AddressDialog.jsx';
import { cartPanel } from '../features/cart/CartDrawer.jsx';
import { dispatchModal } from '../features/dispatch/DispatchDialog.jsx';
const toastRoot = document.querySelector('#toast-root');
let renderId = 0;
function go(to) {
  state.cart = false;
  state.auth = null;
  state.dispatch = null;

  if (location.hash === '#' + to) {
    render();
  } else {
    location.hash = to;
  }

  window.scrollTo(0,0);
}

function notify(message,bad=false) {
  const element = document.createElement('div');
  element.className = 'toast ' + (bad ? 'error' : 'success');
  element.textContent = message;
  toastRoot.append(element);

  setTimeout(() => element.remove(),3500);
}

function closeAuthDialog() {
  state.auth = null;

  const url = path();

  const protectedPage =
    ['/checkout','/orders','/owner','/rider'].includes(url) ||
    url.startsWith('/track/');

  // If login was required for a protected page,
  // return to a public page when closing.
  if (!api.session() && protectedPage) {
    go('/home');
  } else {
    render();
  }
}

// --------------------------------------------------
// RIDER DISPATCH COMPARISON
// --------------------------------------------------

async function renderScreen() {
  const stamp = ++renderId;
  const user = api.session();
  const url = path();
  let screen = '';

  const needsOwner = url==='/owner' && user?.role!=='owner';
  const needsRider = url==='/rider' && user?.role!=='rider';
  const needsCustomer =
    (['/checkout','/orders'].includes(url) ||
    url.startsWith('/track/')) && user?.role!=='customer';

  if (needsOwner || needsRider || needsCustomer) {
    if (user) {
      go(target(user));
      return;
    }

    if (!state.auth) state.role = needsOwner ? 'owner' :
      needsRider ? 'rider' : 'customer';

    state.auth ||= 'login';

    screen = (<> <main className="container section">
      {placeholder('Please log in',
        'Select your role to access your dashboard.')}
    </main> </>);

  } else if (url==='/' || url==='/home' || url==='/dashboard') {
    screen = await home();
  } else if (url.startsWith('/shop/')) {
    screen = await shopPage(url.split('/')[2]);
  } else if (url==='/checkout') {
    screen = await checkout();
  } else if (url==='/orders') {
    screen = await ordersPage();
  } else if (url.startsWith('/track/')) {
    screen = await tracking(url.split('/')[2]);
  } else if (url==='/owner') {
    screen = await ownerPage();
  } else if (url==='/rider') {
    screen = await riderPage();
  } else if (url==='/account') {
    screen = accountPage();
  } else {
    screen = placeholder('Page not found','Return to the shop list.');
  }

  if (stamp !== renderId) return;

  let dialog = null;
  let dialogKey = '';
  if (state.pendingAddress) return;
  if (state.showLocation) { dialog = locationModal(); dialogKey = 'location'; }
  else if (state.auth) {

  dialog = authModal(user => {
    state.auth = null;
    const destination = path();
    go(user.role === 'customer' && ['/checkout','/orders'].includes(destination) ? destination : target(user));
  });

  dialogKey = `${state.auth}-${state.role}`;
}
  else if (state.cart) { dialog = await cartPanel(); dialogKey = 'cart'; }
  else if (state.dispatch) { dialog = await dispatchModal(state.dispatch); dialogKey = 'dispatch'; }
  if (stamp !== renderId) return;
  paint(screen, url, dialog, dialogKey);
  // Uncontrolled search fields preserve the original cross-field filtering behaviour.
  document.querySelectorAll('#global-search,#store-search,#product-search').forEach(el => { el.value = state.query; });

  filterVisible();
}
async function render() {
  try { await renderScreen(); }
  catch (error) {
    console.error(error);
    // Keep the current route usable when the backend reconnects.
    if (!document.querySelector('#app')?.children.length) {
      paint(<main className="container section"><h2>SwiftStore backend is unavailable</h2><p>{error.message}</p><button className="btn btn-primary" onClick={()=>render()}>Retry</button></main>, path(), null, '');
    } else { notify(error.message,true); }
  }
}
function filterVisible() {
  const q = state.query.toLowerCase().trim();
  let visible = 0;

  document.querySelectorAll('.ss-shop-card').forEach(el=>{
    const cat = state.category.toLowerCase();
    const text = el.dataset.search;

    const show = text.includes(q) &&
      (cat==='all' || cat==='groceries' ||
       text.includes(cat==='fresh'?'fresh':cat));

    el.hidden = !show;

    if (show) visible++;
  });

  const count = document.querySelector('#shop-count');

  if (count) {
    count.textContent = `${visible} nearby shops`;
  }

  document.querySelectorAll('.ss-product').forEach(el=>{
    el.hidden = !(
      el.dataset.search.includes(q) &&
      (state.shopCategory==='All' ||
       el.dataset.category===state.shopCategory)
    );
  });
}

function openAuth(role='customer') {
  state.role = role;
  state.auth = 'login';
  state.account = false;
  render();
}

async function selectLocation(id) {
  state.geo = null;
  state.locationId = id;
  state.query = '';
  state.locationSearch = '';
  state.showLocation = false;

sessionStorage.setItem(
  'swiftstore_delivery_location_confirmed',
  'yes'
);


  localStorage.setItem('swiftstore_v1_location',id);
  localStorage.setItem('swiftstore_v2_location_confirmed','yes');

  go('/home');
}

// Browser geolocation; no fabricated GPS shops

async function locate() {
  const button = document.querySelector(
    '[data-act="gps"]'
  );

  if (button) {
    button.disabled = true;
    button.textContent = "📍 Detecting location...";
  }

  try {
    const detected = await locationService.detect();

    // Save temporarily until customer confirms
    state.pendingAddress = detected;

    showAddressConfirmation(detected, { render, go, notify });

  } catch (error) {
    state.pendingAddress = null;
    notify(error.message, true);

    if (button) {
      button.disabled = false;
      button.textContent =
        "📍 Detect my current location";
    }
  }
}

// Register application interactions once at startup.
registerClickEvents({ render, go, notify, closeAuthDialog, selectLocation, locate, openAuth, filterVisible });
registerSearchEvents({ filterVisible });
registerFormEvents({ render, go, notify, filterVisible });
registerValidationEvents({ closeAuthDialog });
registerNavigationEvents({ render });

// Launch SwiftStore
api.restoreSession().finally(render).catch(error => { console.error(error); notify(error.message, true); });
