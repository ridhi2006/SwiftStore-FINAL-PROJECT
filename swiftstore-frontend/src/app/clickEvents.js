import { api } from '../services/api.js';
import { state, target } from './state.js';

export function registerClickEvents({
  render,
  go,
  notify,
  closeAuthDialog,
  selectLocation,
  locate,
  openAuth,
  filterVisible
}) {

  document.addEventListener('click', async event => {

    if (
      state.auth &&
      event.target.classList.contains('ss-auth-backdrop')
    ) {
      closeAuthDialog();
      return;
    }

    const chip = event.target.closest('[data-swift-search]');

    if (chip) {
      const search = document.querySelector('#store-search');

      if (search) {
        search.value = chip.dataset.swiftSearch;

        search.dispatchEvent(
          new Event('input', { bubbles: true })
        );
      }

      document.querySelector('#nearby')
        ?.scrollIntoView({ behavior: 'smooth' });

      return;
    }

    const el = event.target.closest('[data-act]');

    if (!el) return;

    const a = el.dataset.act;

    try {

      if (a === 'scroll-shops') {
        document.querySelector('#nearby')
          ?.scrollIntoView({ behavior: 'smooth' });
      }

      else if (a === 'location') {
        state.showLocation = true;
        render();
      }

      else if (a === 'close-location') {
        state.showLocation = false;
        render();
      }

      else if (a === 'select-location') {
        await selectLocation(el.dataset.id);
      }

      else if (a === 'gps') {
        await locate();
      }

      else if (a === 'account') {
        state.account = !state.account;
        render();
      }

      else if (a === 'auth') {
        openAuth();
      }

      else if (a === 'logout') {
        await api.logout();
        state.account = false;
        go('/home');
        notify('Signed out');
      }

      else if (a === 'cart') {
        state.cart = true;
        render();
      }

      else if (a === 'dismiss') {

        if (state.auth) {
          closeAuthDialog();
          return;
        }

        if (
          event.target === el ||
          el.tagName === 'BUTTON'
        ) {
          state.cart = false;
          state.dispatch = null;
          render();
        }
      }

      else if (a === 'role') {
        state.role = el.dataset.role;
        render();
      }

      else if (a === 'mode') {
        state.auth = el.dataset.mode;
        render();
      }

      else if (a === 'category') {

        state.category = el.dataset.category;

        document.querySelectorAll('[data-act="category"]')
          .forEach(x => x.classList.toggle(
            'selected',
            x.dataset.category === state.category
          ));

        filterVisible();
      }

      else if (a === 'shop-category') {

        state.shopCategory = el.dataset.category;

        document.querySelectorAll('[data-act="shop-category"]')
          .forEach(x => x.classList.toggle(
            'selected',
            x.dataset.category === state.shopCategory
          ));

        filterVisible();
      }

      // Cart quantity management
      else if (a === 'qty') {

        try {

          await api.updateCart(
            el.dataset.shop,
            el.dataset.product,
            Number(el.dataset.delta)
          );

        } catch (err) {

          if (err.message !== 'DIFFERENT_SHOP') {
            throw err;
          }

          if (!confirm(
            'Your cart has items from another shop. Replace the cart?'
          )) return;

          await api.updateCart(
            el.dataset.shop,
            el.dataset.product,
            Number(el.dataset.delta),
            true
          );
        }

        render();
      }

      // Order lifecycle transitions
      else if (a === 'transition') {

        const order = await api.transition(
          el.dataset.id,
          el.dataset.step
        );

        notify(
          order.status === 'PACKED'
            ? 'Ready for pickup. No eligible rider yet; retry assignment.'
            : order.status === 'ASSIGNED'
              ? 'Rider assigned.'
              : 'Order updated'
        );

        render();
      }

      // Rider online/offline
      else if (a === 'rider-availability') {

        await api.updateRider({
          available: el.dataset.online === 'true'
        });

        notify('Availability updated');

        render();
      }

      // Rider GPS location
      else if (a === 'rider-location') {

        if (!navigator.geolocation) {
          throw new Error('Geolocation unavailable.');
        }

        const p = await new Promise(
          (resolve, reject) =>
            navigator.geolocation.getCurrentPosition(
              resolve,
              reject,
              {
                enableHighAccuracy: true,
                timeout: 15000
              }
            )
        );

        await api.updateRider({
          lat: p.coords.latitude,
          lng: p.coords.longitude
        });

        notify('Rider location updated');

        render();
      }

      // Open rider assignment dialog
      else if (a === 'dispatch') {

        state.dispatch = el.dataset.id;

        render();
      }

      // Confirm rider assignment
      else if (a === 'confirm-assign') {

        const result = await api.assign(el.dataset.id);

        state.dispatch = null;

        notify(
          result.rider
            ? 'Assigned ' + result.rider.name
            : 'No eligible rider available. Retry later.',
          !result.rider
        );

        render();
      }

      // Show or hide password
      else if (a === 'show-password') {

        const input = document.getElementById(
          el.dataset.target
        );

        if (!input) return;

        const show = input.type === 'password';

        input.type = show ? 'text' : 'password';

        el.textContent = show ? 'Hide' : 'Show';

        el.setAttribute(
          'aria-pressed',
          String(show)
        );

        el.setAttribute(
          'aria-label',
          show ? 'Hide password' : 'Show password'
        );
      }

    } catch (err) {

      notify(err.message, true);

      console.error(err);
    }
  });
}