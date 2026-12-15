import { commerce } from './commerce-service.js';
import { LOCATIONS } from '../data/data.js';

import * as auth from '../auth/auth-api.js';
let currentUser = null;
function setUser(user) {
  currentUser = user ? {...user, role: user.role.toLowerCase(), shopId: user.shopIds?.[0]} : null;
  return currentUser;
}
const wait = (ms = 100) =>
  new Promise(resolve => setTimeout(resolve, ms));

// No frontend mock shops or products
let cached = {
  shops: [],
  products: [],
  riders: [],
  orders: []
};

let inFlight;

// Fetch actual backend data
async function readRemote() {

  if (!inFlight) {

    inFlight = commerce.state()
      .then(db => {

        cached = db;

        const cart = api.getCart();

        const items = cart.items.filter(
          i => db.products.some(
            p => p.id === i.productId &&
                 p.shopId === cart.shopId
          )
        );

        if (items.length !== cart.items.length) {

          localStorage.setItem(
            'swiftstore_v1_cart',
            JSON.stringify({
              shopId: items.length ? cart.shopId : null,
              items
            })
          );
        }

        return db;
      })

      .finally(() => {
        inFlight = null;
      });
  }

  return inFlight;
}

function read() {
  return cached;
}

function error(message) {
  throw new Error(message);
}

// Haversine distance calculation
export function kmBetween(a, b) {

  const toRad = deg => deg * Math.PI / 180;

  const R = 6371;

  const dLat = toRad(b.lat - a.lat);

  const dLng = toRad(b.lng - a.lng);

  const h =

    Math.sin(dLat / 2) ** 2 +

    Math.cos(toRad(a.lat)) *
    Math.cos(toRad(b.lat)) *
    Math.sin(dLng / 2) ** 2;

  return 2 * R *
    Math.asin(Math.min(1, Math.sqrt(h)));
}

export const api = {

  locations: LOCATIONS,

  allShops() {

    return read().shops.filter(
      shop => shop.verified
    );
  },

  allRiders() {
    return read().riders;
  },

  // Nearby shops within 15 km
  async getShops(coords) {

    await wait();

    return (await readRemote()).shops

      .filter(shop => shop.verified)

      .map(shop => ({
        ...shop,
        distance: kmBetween(coords, shop)
      }))

      .filter(shop => shop.distance <= 15)

      .sort(
        (a, b) => a.distance - b.distance
      );
  },

  async getShop(id) {

    await wait();

    return (await readRemote()).shops.find(
      shop => shop.id === id
    ) || null;
  },

  // Products from shared backend
  async getProducts(shopId) {

    await wait();

    return (await readRemote()).products.filter(
      product => product.shopId === shopId
    );
  },

  // Shopping cart
  getCart() {

    try {

      return JSON.parse(
        localStorage.getItem('swiftstore_v1_cart')
      ) || {
        shopId: null,
        items: []
      };

    } catch {

      return {
        shopId: null,
        items: []
      };
    }
  },

  setCart(cart) {

    localStorage.setItem(
      'swiftstore_v1_cart',
      JSON.stringify(cart)
    );

    window.dispatchEvent(
      new Event('swiftstore:update')
    );
  },

  async updateCart(
    shopId,
    productId,
    delta,
    replaceShop = false
  ) {

    await wait(30);

    const db = await readRemote();

    const product = db.products.find(
      p => p.id === productId &&
           p.shopId === shopId
    );

    if (!product) {
      error('Product not found.');
    }

    let cart = this.getCart();

    // One shop per order
    if (
      cart.items.length &&
      cart.shopId !== shopId
    ) {

      if (!replaceShop) {
        error('DIFFERENT_SHOP');
      }

      cart = {
        shopId,
        items: []
      };
    }

    cart.shopId = shopId;

    const item = cart.items.find(
      i => i.productId === productId
    );

    const current = item?.qty || 0;

    const next = Math.max(0, current + delta);

    if (
      delta > 0 &&
      next > product.stock
    ) {
      error(`Only ${product.stock} units available.`);
    }

    cart.items = cart.items.filter(
      i => i.productId !== productId
    );

    if (next > 0) {

      cart.items.push({
        productId,
        qty: next
      });
    }

    if (!cart.items.length) {
      cart.shopId = null;
    }

    this.setCart(cart);

    return cart;
  },

  async getCartDetails() {

    await wait(30);

    const cart = this.getCart();

    const db = await readRemote();

    const items = cart.items

      .map(item => ({
        ...db.products.find(
          p => p.id === item.productId
        ),
        qty: item.qty
      }))

      .filter(
        item => item.id &&
                item.shopId === cart.shopId
      );

    const shop = db.shops.find(
      s => s.id === cart.shopId
    ) || null;

    const subtotal = items.reduce(
      (total, item) =>
        total + item.price * item.qty,
      0
    );

    return {
      shop,
      items,
      subtotal
    };
  },

  // Create order and deduct stock on backend
  async createOrder(details) {

    const cart = this.getCart();

    const order = await commerce.order({

      ...details,

      customerEmail:
        this.session()?.email || '',

      shopId: cart.shopId,

      items: cart.items
    });

    this.setCart({
      shopId: null,
      items: []
    });

    return order;
  },

  // Fetch dashboard-specific orders
  async getOrders({
    shopId,
    riderId,
    customerEmail
  } = {}) {

    return (await readRemote()).orders.filter(

      o =>

        (!shopId || o.shopId === shopId) &&

        (!riderId || o.riderId === riderId) &&

        (!customerEmail ||
          o.customerEmail === customerEmail)
    );
  },

  async getOrder(id) {

    return (await readRemote()).orders.find(
      o => o.id === id
    ) || null;
  },

  // Fetch available rider records
  async getRiders() {

    return (await readRemote()).riders;
  },

  // Calculate rider assignment scores
  async getDispatchScores(id) {

    return commerce.scores(id);
  },

  // Update order status
  async transition(id, action) {

    return commerce.transition(
      id,
      action,
      this.session()
    );
  },

  // Assign best eligible rider
  async assign(id) {

    return commerce.assign(
      id,
      this.session()
    );
  },

  // Update rider availability and GPS
  async updateRider(fields) {

    const actor = this.session();

    return commerce.updateRider(
      actor.riderId,
      {
        ...fields,
        actor
      }
    );
  },

  async refresh() {
    return readRemote();
  },

  // Current user session
  session: () => currentUser,
  async restoreSession() {
    try { setUser((await auth.me()).user); }
    catch (error) { setUser(null); if (error.status !== 401) throw error; }
  },
  async login(email, password) { return setUser((await auth.login(email, password)).user); },
  register: auth.register,
  async logout() { await auth.logout(); setUser(null); }
};
