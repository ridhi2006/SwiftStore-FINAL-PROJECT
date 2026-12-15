import { state } from './state.js';

export function registerSearchEvents({ filterVisible }) {
  // SEARCH EVENTS
  // --------------------------------------------------

  document.addEventListener('input',e=>{
    if (
      e.target.id==='store-search' ||
      e.target.id==='global-search' ||
      e.target.id==='product-search'
    ) {
      state.query = e.target.value;

      document.querySelectorAll(
        '#store-search,#product-search,#global-search'
      ).forEach(x=>{
        if (x!==e.target) x.value=state.query;
      });

      filterVisible();
    }

    if (e.target.id==='location-search') {
      state.locationSearch = e.target.value;

      document.querySelectorAll('#location-list button')
        .forEach(button=>{
          button.hidden = !button.textContent
            .toLowerCase()
            .includes(state.locationSearch.toLowerCase());
        });
    }
  });

  // --------------------------------------------------
}
