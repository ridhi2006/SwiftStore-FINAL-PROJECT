const { fail } = require('../utils/validation');

const valid = p =>
  Number.isFinite(p?.lat) &&
  Number.isFinite(p?.lng) &&
  Math.abs(p.lat) <= 90 &&
  Math.abs(p.lng) <= 180;

const pickup = new Set([

  'RIDER_ACCEPTED',
  'ARRIVED_AT_PICKUP'

]);

const delivery = new Set([

  'PICKED_UP',
  'OUT_FOR_DELIVERY'

]);

const cache = new Map();

let nextRequest = 0;


// Determine rider destination

function routeInput(state, id, actor, now = Date.now()) {

  const order = state.orders.find(
    o => o.id === id
  );

  if (!order) {
    fail('Order not found.', 404);
  }

  const allowed = actor && (

    (
      actor.role === 'customer' &&
      actor.email === order.customerEmail
    ) ||

    (
      actor.role === 'owner' &&
      actor.shopId === order.shopId
    ) ||

    (
      actor.role === 'rider' &&
      order.riderId &&
      actor.riderId === order.riderId
    )
  );

  if (!allowed) {
    fail('Order not available.', 403);
  }

  const leg = pickup.has(order.status)

    ? 'pickup'

    : delivery.has(order.status)

      ? 'delivery'

      : null;

  if (!leg) {

    return {

      available: false,

      reason: 'Road route is available after rider acceptance.'
    };
  }

  const rider = state.riders.find(
    r => r.id === order.riderId
  );

  const to = leg === 'pickup'

    ? state.shops.find(
        s => s.id === order.shopId
      )

    : order.dropLocation;

  if (!valid(to)) {

    return {

      available: false,

      reason: 'Destination pin unavailable. Older orders may not have one.'
    };
  }

  const age =
    now - Date.parse(rider?.locationUpdatedAt);

  if (

    !valid(rider) ||

    !Number.isFinite(age) ||

    age < 0 ||

    age > 30000

  ) {

    return {

      available: false,

      reason: 'Waiting for fresh rider GPS.'
    };
  }

  return {

    available: true,

    leg,

    from: {
      lat: rider.lat,
      lng: rider.lng
    },

    to: {
      lat: to.lat,
      lng: to.lng
    },

    riderId: rider.id
  };
}


// Fetch actual road route

async function getRoute(

  state,
  id,
  actor,

  {
    fetcher = fetch,
    base = process.env.OSRM_BASE_URL,
    now = Date.now()
  } = {}

) {

  const input = routeInput(
    state, id, actor, now
  );

  if (!input.available) {
    return input;
  }

  if (!base) {

    return {

      available: false,

      reason: 'Road routing is not configured on the server.'
    };
  }

  const {
    from,
    to,
    leg,
    riderId
  } = input;

  const key = JSON.stringify([

    base,
    id,
    leg,
    riderId,
    to.lat,
    to.lng

  ]);

  const saved = cache.get(key);

  if (saved && now - saved.at < 30000) {

    return saved.promise;
  }

  // Remove expired route cache

  for (const [k, v] of cache) {

    if (now - v.at > 120000) {
      cache.delete(k);
    }
  }

  if (cache.size >= 500) {

    cache.delete(
      cache.keys().next().value
    );
  }

  if (now < nextRequest) {

    return {

      available: false,

      reason: 'Routing busy. Retrying shortly.'
    };
  }

  nextRequest = now + 1000;

  const promise = (async () => {

    try {

      const coords =
        `${from.lng},${from.lat};${to.lng},${to.lat}`;

      const url =

        `${base.replace(/\/$/, '')}` +

        `/route/v1/driving/${coords}` +

        '?overview=full&geometries=geojson&steps=false';

      const response = await fetcher(url, {

        signal: AbortSignal.timeout(8000)

      });

      if (!response.ok) {
        throw Error('Routing provider error');
      }

      const body = await response.json();

      const route = body.routes?.[0];

      if (

        body.code !== 'Ok' ||

        !route ||

        !Number.isFinite(route.distance) ||

        route.distance < 0 ||

        !Number.isFinite(route.duration) ||

        route.duration < 0 ||

        !Array.isArray(route.geometry?.coordinates) ||

        route.geometry.coordinates.length < 2

      ) {
        throw Error('No road route');
      }

      // OSRM uses longitude, latitude.
      // Leaflet uses latitude, longitude.

      const points = route.geometry.coordinates.map(
        ([lng, lat]) => [lat, lng]
      );

      if (
        !points.every(
          ([lat, lng]) => valid({ lat, lng })
        )
      ) {
        throw Error('Invalid route');
      }

      return {

        available: true,

        leg,

        points,

        distanceMeters: route.distance,

        durationSeconds: route.duration,

        calculatedAt: new Date(now).toISOString()
      };

    } catch {

      return {

        available: false,

        reason: 'Road route unavailable. GPS tracking still works.'
      };
    }

  })();

  cache.set(key, {
    at: now,
    promise
  });

  return promise;
}

module.exports = {

  routeInput,

  getRoute
};