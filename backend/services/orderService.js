const { randomUUID } = require('node:crypto');

const {
  fail,
  text,
  integer,
  shopFor
} = require('../utils/validation');

function distance(a, b) {

  const rad = x => x * Math.PI / 180;

  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
    Math.cos(rad(b.lat)) *
    Math.sin(rad(b.lng - a.lng) / 2) ** 2;

  return 12742 *
    Math.asin(Math.min(1, Math.sqrt(h)));
}

const validCoords = r =>
  Number.isFinite(r?.lat) &&
  Number.isFinite(r?.lng) &&
  Math.abs(r.lat) <= 90 &&
  Math.abs(r.lng) <= 180;


// CREATE CUSTOMER ORDER

function createOrder(state, body) {

  const name = text(body.name);
  const phone = text(body.phone, 16);
  const address = text(body.address, 500);
  const shopId = body.shopId;

  if (
    !name ||
    !address ||
    !(/^[0-9+()\s-]{8,16}$/).test(phone)
  ) {
    fail('Enter name, valid phone and delivery address.');
  }

  const shop = shopFor(state, shopId);

  // Validate customer delivery location

  const dropLocation = body.dropLocation;

  if (!validCoords(dropLocation)) {
    fail('Confirm a valid delivery pin before placing the order.');
  }

  if (
    !validCoords(shop) ||
    distance(shop, dropLocation) > 15
  ) {
    fail('Delivery pin must be within 15 km of the shop.');
  }

  if (
    !Array.isArray(body.items) ||
    !body.items.length ||
    body.items.length > 150
  ) {
    fail('Your cart is empty or invalid.');
  }

  const seen = new Set();

  let subtotal = 0;

  const items = body.items.map(({ productId, qty }) => {

    const p = state.products.find(
      p => p.id === productId &&
           p.shopId === shopId
    );

    if (
      !p ||
      seen.has(productId) ||
      !integer(qty) ||
      p.stock < qty
    ) {
      fail('Insufficient stock. Please review your cart.', 409);
    }

    seen.add(productId);

    subtotal += p.price * qty;

    return {
      productId,
      qty
    };
  });

  const deliveryFee = subtotal >= 499 ? 0 : 29;

  const now = new Date().toISOString();

  const order = {

    id: `SS${Date.now()}-${randomUUID().slice(0, 6)}`,

    customerEmail: text(body.customerEmail),

    shopId,
    items,
    subtotal,
    deliveryFee,

    total: subtotal + deliveryFee,

    name,
    phone,
    address,

    dropLocation: {
      lat: dropLocation.lat,
      lng: dropLocation.lng
    },

    landmark: text(body.landmark),

    payment:
      body.paymentMethod === 'online'
        ? 'ONLINE'
        : 'COD',

    status: 'PLACED',

    riderId: null,

    createdAt: now,

    timeline: [
      {
        status: 'PLACED',
        at: now
      }
    ]
  };

  // Deduct stock

  for (const item of items) {

    state.products.find(
      p => p.id === item.productId
    ).stock -= item.qty;

    state.stockMovements.push({

      id: randomUUID(),

      shopId,

      productId: item.productId,

      orderId: order.id,

      delta: -item.qty,

      type: 'ORDER',

      at: now
    });
  }

  state.orders.unshift(order);

  return order;
}


// ORDER UTILITIES

const findOrder = (state, id) =>
  state.orders.find(o => o.id === id) ||
  fail('Order not found.', 404);

const activeStatuses = new Set([

  'ASSIGNED',
  'RIDER_ACCEPTED',
  'ARRIVED_AT_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY'

]);

const units = o =>
  o.items.reduce((n, i) => n + i.qty, 0);

const jobs = (state, id) =>
  state.orders.filter(
    o => o.riderId === id &&
         activeStatuses.has(o.status)
  );

function syncLoad(state, id) {

  const rider = state.riders.find(
    r => r.id === id
  );

  if (rider) {
    rider.activeDeliveries =
      jobs(state, id).length;
  }
}

function setStatus(o, status, extra = {}) {

  o.status = status;

  o.timeline.push({

    status,

    at: new Date().toISOString(),

    ...extra
  });
}


// SMART RIDER SCORING

function scores(state, id) {

  const order = findOrder(state, id);

  const shop = shopFor(state, order.shopId);

  const excluded = new Set(
    order.rejectedRiderIds || []
  );

  return state.riders.map(rider => {

    const current = jobs(state, rider.id);

    const activeDeliveries = current.length;

    const remainingCapacity =
      Number(rider.capacity) -
      current.reduce((n, j) => n + units(j), 0);

    const d =
      validCoords(rider) && validCoords(shop)
        ? distance(rider, shop)
        : null;

    const reliability =
      Number.isFinite(rider.reliability)
        ? Math.min(5, Math.max(0, rider.reliability))
        : 0;

    const reason =

      !rider.available
        ? 'Offline'

      : excluded.has(rider.id)
        ? 'Rejected this order'

      : d === null
        ? 'Location unavailable'

      : d > 15
        ? 'Outside pickup radius'

      : activeDeliveries >= 3
        ? 'Too many deliveries'

      : !(remainingCapacity >= units(order))
        ? 'Insufficient capacity'

      : '';

    return {

      ...rider,

      activeDeliveries,

      remainingCapacity,

      distance: d,

      eligible: !reason,

      reason,

      score: d === null
        ? null
        : Math.round(
            100 -
            d * 4 -
            activeDeliveries * 16 +
            reliability * 6
          )
    };

  }).sort((a, b) =>

    Number(b.eligible) - Number(a.eligible) ||

    (b.score ?? -Infinity) -
    (a.score ?? -Infinity) ||

    String(a.id).localeCompare(String(b.id))

  );
}


// AUTOMATIC RIDER ASSIGNMENT

function assign(state, id) {

  const order = findOrder(state, id);

  if (order.status === 'ASSIGNED') {

    return {

      order,

      rider: state.riders.find(
        r => r.id === order.riderId
      ) || null,

      ranked: []
    };
  }

  if (order.status !== 'PACKED') {
    fail('Order must be packed first.', 409);
  }

  const ranked = scores(state, id);

  const best = ranked.find(r => r.eligible);

  if (!best) {

    return {
      order,
      rider: null,
      ranked
    };
  }

  order.riderId = best.id;

  setStatus(order, 'ASSIGNED', {
    riderId: best.id
  });

  syncLoad(state, best.id);

  return {
    order,
    rider: best,
    ranked
  };
}


// ORDER STATUS TRANSITIONS

function transition(state, id, action, actor = {}) {

  const order = findOrder(state, id);

  const allowed = {

    accept: ['PLACED', 'ACCEPTED'],

    reject: ['PLACED', 'REJECTED'],

    pack: ['ACCEPTED', 'PACKED'],

    riderAccept: ['ASSIGNED', 'RIDER_ACCEPTED'],

    riderReject: ['ASSIGNED', 'PACKED'],

    arrive: [
      'RIDER_ACCEPTED',
      'ARRIVED_AT_PICKUP'
    ],

    pickup: [
      'ARRIVED_AT_PICKUP',
      'PICKED_UP'
    ],

    outForDelivery: [
      'PICKED_UP',
      'OUT_FOR_DELIVERY'
    ],

    deliver: [
      'OUT_FOR_DELIVERY',
      'DELIVERED'
    ]
  };

  if (
    !Object.hasOwn(allowed, action) ||
    order.status !== allowed[action][0]
  ) {
    fail(
      `Action not allowed when status is ${order.status}.`,
      409
    );
  }

  actor = actor || {};

  const ownerAction = [
    'accept',
    'reject',
    'pack'
  ].includes(action);

  if (

    ownerAction

      ? actor.role !== 'owner' ||
        actor.shopId !== order.shopId

      : actor.role !== 'rider' ||
        !order.riderId ||
        actor.riderId !== order.riderId

  ) {
    fail('This order is not assigned to your dashboard.', 403);
  }

  const at = new Date().toISOString();

  // Rider rejects delivery

  if (action === 'riderReject') {

    const oldRider = order.riderId;

    order.rejectedRiderIds = [

      ...new Set([
        ...(order.rejectedRiderIds || []),
        oldRider
      ])

    ];

    order.riderId = null;

    setStatus(order, 'PACKED', {

      event: 'RIDER_REJECTED',

      riderId: oldRider
    });

    syncLoad(state, oldRider);

    assign(state, id);

    return order;
  }

  setStatus(order, allowed[action][1]);

  // Restore stock if shop rejects

  if (action === 'reject') {

    for (const item of order.items) {

      const product = state.products.find(
        p => p.id === item.productId &&
             p.shopId === order.shopId
      );

      if (product) {

        product.stock += item.qty;

        state.stockMovements.push({

          id: randomUUID(),

          shopId: order.shopId,

          productId: product.id,

          orderId: order.id,

          delta: item.qty,

          type: 'ORDER_REJECTED',

          at
        });
      }
    }
  }

  // Auto assign after packing

  if (action === 'pack') {
    assign(state, id);
  }

  // Release rider capacity

  if (action === 'deliver') {
    syncLoad(state, order.riderId);
  }

  return order;
}


// LIVE RIDER GPS UPDATES

function updateRider(state, id, body) {

  const rider = state.riders.find(
    r => r.id === id
  ) || fail('Rider not found.', 404);

  if (

    typeof body.available !== 'boolean' &&

    body.lat === undefined &&

    body.lng === undefined

  ) {
    fail('Provide availability or coordinates.');
  }

  if (
    body.lat !== undefined ||
    body.lng !== undefined
  ) {

    if (!validCoords(body)) {
      fail('Invalid rider coordinates.');
    }

    rider.lat = body.lat;

    rider.lng = body.lng;

    rider.locationUpdatedAt =
      new Date().toISOString();
  }

  if (typeof body.available === 'boolean') {

    rider.available = body.available;
  }

  syncLoad(state, id);

  return rider;
}

module.exports = {

  createOrder,

  transition,

  scores,

  assign,

  updateRider
};