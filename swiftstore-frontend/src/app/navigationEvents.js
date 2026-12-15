import { io } from 'socket.io-client';
import { API_BASE } from '../services/commerce-service.js';
import { state, path } from './state.js';

export function registerNavigationEvents({ render }) {
  // NAVIGATION AND AUTO REFRESH
  // --------------------------------------------------

  window.addEventListener('hashchange',()=>{
    state.category = 'All';
    state.shopCategory = 'All';
    state.query = '';
    state.cart = false;
    state.account = false;
    state.dispatch = null;

    render();
  });

  window.addEventListener('storage',event=>{
    if (event.key?.startsWith('swiftstore_')) {
      render();
    }
  });

  // Real-time stock changes also reach customers browsing a store in another tab.
  const socket = io(API_BASE, { withCredentials: true });
  let pending;
  socket.on('inventory:changed',()=>{ clearTimeout(pending); pending=setTimeout(()=>render(),150); });
  socket.on('connect',()=>render());
  // Refresh active order pages every 4.5 seconds
  setInterval(()=>{
    if (
      ['/orders','/owner','/rider'].includes(path()) ||
      path().startsWith('/track/') || path().startsWith('/shop/') || path()==='/checkout'
    ) {
      render();
    }
  },4500);
}
