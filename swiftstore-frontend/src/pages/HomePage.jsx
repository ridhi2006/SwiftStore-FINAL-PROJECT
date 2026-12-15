import React from 'react';
import { api } from '../services/api.js';
import { state, placeName, coord } from '../app/state.js';
import { action } from '../components/ui.jsx';
import { StoreCard } from '../components/StoreCard.jsx';
import { STORE_PHOTO, handleImageError } from '../utils/images.js';
import '../styles/homepage-premium.css';

const paths = {
  All: <><path d="M3 10h18l-2 10H5L3 10ZM8 10l4-7 4 7M9 14v3m6-3v3"/></>,
  Groceries: <><path d="M7 3h10l-1 4 3 4v9H5v-9l3-4-1-4ZM8 7h8M5 14h14"/><path d="M12 12v6m-2-4 2 2 2-2"/></>,
  Fresh: <><path d="M12 21c-6 0-10-4-8-10 2-4 6-3 8 0 2-3 6-4 8 0 2 6-2 10-8 10ZM12 11V6c0-3 3-4 6-3-1 3-3 4-6 4"/></>,
  Dairy: <><path d="M8 3h8l4 6v12H4V9l4-6Zm0 0v6h12M4 9h4v12M8 13h8v4H8"/></>,
  Household: <><path d="M9 3h7v4h-2v3c4 1 5 4 5 8v3H5v-5c0-3 2-5 4-6V3Zm0 4h5M5 15h14"/></>,
  Snacks: <><path d="M5 3h14l-1 4 1 10-1 4H6l-1-4L6 7 5 3Zm1 4h12M6 17h12"/><path d="M9 10h6v4H9z"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  shop: <><path d="M3 9l2-6h14l2 6M3 9v3a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9H3M5 15v6h14v-6M10 21v-6h4v6"/></>,
  wallet: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M16 10h5v5h-5a2.5 2.5 0 0 1 0-5Z"/></>,
  route: <><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
};
function Glyph({name, size=24}) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>; }
const categories = ['All','Groceries','Fresh','Dairy','Household','Snacks'];
const suggestions = ['Milk','Rice','Bread','Biscuits'];

// The controller remains the single source of truth for query/category state.
function searchNearby(event, query) {
  const root = event.currentTarget.closest('.ss-home');
  const input = root?.querySelector('#store-search');
  if (!input) return;
  root.querySelector('[data-act="category"][data-category="All"]')?.click();
  input.value = query;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  root.querySelector('#nearby')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  input.focus({ preventScroll: true });
}

function movePhoto(event) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = event.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty('--ss-mx', `${((event.clientX-box.left)/box.width-.5)*12}px`);
  el.style.setProperty('--ss-my', `${((event.clientY-box.top)/box.height-.5)*12}px`);
}
function resetPhoto(event) { event.currentTarget.style.removeProperty('--ss-mx'); event.currentTarget.style.removeProperty('--ss-my'); }

// Native Web Animations: no hidden content if unsupported; observer cleans up on unmount.
function useReveal(ref) {
  React.useEffect(() => {
    const root = ref.current;
    if (!root || !('IntersectionObserver' in window) || !Element.prototype.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animations = [];
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        if (entry.target.hidden) return;
        const animation = entry.target.animate([{opacity:0.45, translate:'0 14px'}, {opacity:1, translate:'0 0'}], {duration:420, delay:Number(entry.target.dataset.motionDelay || 0), easing:'cubic-bezier(.22,.75,.25,1)',fill:'none'});
        animations.push(animation);
      });
    }, {threshold:.12});
    root.querySelectorAll('[data-motion-reveal], .ss-shop-card').forEach(el => observer.observe(el));
    return () => { observer.disconnect(); animations.forEach(a=>a.cancel()); };
  });
}

// Existing API calls and search indexing are intentionally unchanged.
export async function home() {
  const shops = await api.getShops(coord());
  const details = await Promise.all(
    shops.map(async s => ({
      s,
      search: s.name + ' ' + s.neighborhood + ' ' +
        (await api.getProducts(s.id)).map(p => p.name).join(' ')
    }))
  );
  const user = api.session();
  return <HomePage shops={shops} details={details} user={user} />;
}

export function HomePage({ shops, details, user }) {
  const root = React.useRef(null);
  useReveal(root);
  const nearest = shops.reduce((best,s) => Number.isFinite(s.distance) && (!best || s.distance < best.distance) ? s : best, null);
  return (
    <main className="ss-home ss-motion-home" ref={root}>
      <div className="container ss-home-shell">
        <div className="ss-motion-topline">
          <span><span className="ss-motion-dot"/> DELIVERY AREA</span>
          <span className="ss-motion-location"><Glyph name="pin" size={15}/>{placeName()} {action('Change', 'location', {}, 'ss-home-location-link')}</span>
        </div>
        {user?.role === 'customer' && <div className="ss-home-welcome"><div><h2>Hello, {(user.name || 'there').split(' ')[0]}.</h2></div><a href="#/orders">My orders →</a></div>}
        <section className="ss-home-hero" aria-labelledby="ss-home-title">
          <div className="ss-home-copy">
            
            <h1 id="ss-home-title"><span>Your favourite</span><span>local shops,</span><em>one tap away.</em></h1>
            <p>Shop everyday essentials from the neighbourhood stores you know and love. Delivered, without the detour.</p>
            <div className="ss-home-actions">
              {action(<>Explore nearby stores <Glyph name="arrow" size={19}/></>, 'scroll-shops', {}, 'ss-home-btn ss-home-btn-primary')}
              {action(<><Glyph name="pin" size={17}/> Set location</>, 'location', {}, 'ss-home-btn ss-home-btn-secondary')}
            </div>
            <div className="ss-motion-quick"><span>Looking for</span>{suggestions.map(q=><button type="button" key={q} onClick={e=>searchNearby(e,q)}>{q}<Glyph name="arrow" size={13}/></button>)}</div>
          </div>
          <div className="ss-home-visual" onPointerMove={movePhoto} onPointerLeave={resetPhoto}>
            <div className="ss-motion-image-fallback" aria-hidden="true"><Glyph name="shop" size={100}/></div>
            <img className="ss-motion-hero-image" src={STORE_PHOTO} alt="Fresh groceries at a local market" onError={handleImageError} fetchPriority="high"/>
            <div className="ss-motion-photo-shade"/>
            
            
            <div className="ss-motion-market-card">
              <div className="ss-motion-market-header"><Glyph name="shop" size={23}/><span>YOUR LOCAL MARKET</span></div>
              <div className="ss-motion-market-count"><strong>{shops.length}</strong><span>{shops.length === 1 ? 'registered store' : 'registered stores'}<br/>near your location</span></div>
              {nearest ? <a href={'#/shop/'+nearest.id} className="ss-motion-nearest"><span><small>CLOSEST REGISTERED STORE</small><b>{nearest.name}</b><small>{nearest.distance.toFixed(1)} km away</small></span><Glyph name="arrow" size={21}/></a> : action(<>Explore another location <Glyph name="arrow" size={17}/></>, 'location', {}, 'ss-motion-nearest')}
            </div>
          </div>
        </section>
        <section className="ss-home-benefits" aria-label="Shopping benefits" data-motion-reveal>
          {[["shop","Your store, your choice","Shop from local businesses"],["pin","Close to home","15 km discovery radius"],["wallet","Pay your way","Cash on delivery available"],["route","Follow your order","Track delivery progress"]].map(([icon,title,desc],i)=><div className="ss-home-benefit" key={title}><span><Glyph name={icon} size={24}/></span><div><strong>{title}</strong><small>{desc}</small></div><small className="ss-motion-benefit-index">0{i+1}</small></div>)}
        </section>
        <section className="ss-home-discovery" id="nearby">
          <div className="ss-home-section-heading" data-motion-reveal><div><h2>What are you looking for?</h2></div><span className="ss-home-hint">Explore by category.</span></div>
          <div className="ss-home-categories" aria-label="Filter nearby shops by category">
            {categories.map((category,i)=>action(<><span className="ss-home-category-icon"><Glyph name={category} size={37}/></span><span className="ss-motion-category-label">{category}<Glyph name="arrow" size={16}/></span></>,'category',{'data-category':category,'data-motion-reveal':'','data-motion-delay':i*38},'ss-home-category category-pill '+(state.category===category?'selected':'')))}
          </div>
          <div className="ss-home-section-heading ss-home-nearby-heading" data-motion-reveal><div><h2>Meet your local stores.</h2><p>Showing shops near <strong>{placeName()}</strong>. {action('Change location','location',{},'ss-home-location-link')}</p></div><label className="ss-home-search"><Glyph name="search" size={21}/><input className="ss-filter" id="store-search" aria-label="Search nearby shops or products" placeholder="Find a shop or product…" defaultValue={state.query}/></label></div>
          <div className="ss-home-results"><b id="shop-count" aria-live="polite">{shops.length} nearby shops</b><button type="button" className="ss-motion-clear" onClick={e=>searchNearby(e,'')}>Reset filters</button><span>Within 15 km</span></div>
          <div className="store-grid ss-home-store-grid" id="shop-grid">
            {details.length ? details.map(({s,search})=><StoreCard key={s.id} s={s} searchText={search}/>) : <div className="ss-home-empty"><span><Glyph name="shop" size={46}/></span><h3>No registered shops near this location yet.</h3><p>Try another delivery location to discover more local stores.</p>{action('Change delivery location','location',{},'ss-home-btn ss-home-btn-primary')}</div>}
            {details.length>0&&<div className="ss-home-no-results"><h3>No matching shops</h3><p>Try another search or select a different category.</p><button type="button" className="ss-home-btn ss-home-btn-primary" onClick={e=>searchNearby(e,'')}>Clear search and category</button></div>}
          </div>
        </section>
      </div>
    </main>
  );
}