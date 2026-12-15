const { test } = require('node:test');

const assert = require('node:assert/strict');

const {
  createOrder
} = require('../services/orderService');

const {
  routeInput,
  getRoute
} = require('../services/routingService');

const now = Date.now();

const owner = {
  role: 'owner',
  shopId: 's'
};

function state() {

  return {

    shops: [
      { id: 's', lat: 30, lng: 76 }
    ],

    products: [
      { id: 'p', shopId: 's', stock: 5, price: 10 }
    ],

    orders: [],

    stockMovements: [],

    riders: [

      {
        id: 'r',
        lat: 30.002,
        lng: 76,
        locationUpdatedAt: new Date(now).toISOString()
      }

    ]
  };
}

const body = {

  shopId: 's',

  name: 'Test',

  phone: '9876543210',

  address: 'Test road',

  customerEmail: 'test@example.com',

  items: [
    { productId: 'p', qty: 1 }
  ]
};

test('checkout validates delivery pin before stock deduction', () => {

  const s = state();

  assert.throws(
    () => createOrder(s, body),
    /delivery pin/i
  );

  assert.throws(

    () => createOrder(s, {

      ...body,

      dropLocation: { lat: 31, lng: 76 }

    }),

    /15 km/
  );

  assert.equal(s.products[0].stock, 5);

  const order = createOrder(s, {

    ...body,

    dropLocation: { lat: 30.01, lng: 76 }

  });

  assert.deepEqual(
    order.dropLocation,
    { lat: 30.01, lng: 76 }
  );

  assert.equal(s.products[0].stock, 4);
});


test('routing switches destination and rejects stale GPS', () => {

  const s = state();

  const order = createOrder(s, {

    ...body,

    dropLocation: { lat: 30.01, lng: 76 }

  });

  order.riderId = 'r';

  order.status = 'RIDER_ACCEPTED';

  assert.equal(
    routeInput(s, order.id, owner, now).to.lat,
    30
  );

  order.status = 'OUT_FOR_DELIVERY';

  assert.equal(
    routeInput(s, order.id, owner, now).to.lat,
    30.01
  );

  assert.equal(

    routeInput(
      s, order.id, owner, now + 31000
    ).available,

    false
  );

  assert.throws(

    () => routeInput(

      s,

      order.id,

      { role: 'owner', shopId: 'wrong' },

      now
    ),

    /not available/
  );
});


test('OSRM route geometry conversion and ETA', async () => {

  const s = state();

  const order = createOrder(s, {

    ...body,

    dropLocation: { lat: 30.01, lng: 76 }

  });

  order.riderId = 'r';

  order.status = 'OUT_FOR_DELIVERY';

  let calls = 0;

  const fetcher = async url => {

    calls++;

    assert.ok(
      url.includes('76,30.002;76,30.01')
    );

    return {

      ok: true,

      json: async () => ({

        code: 'Ok',

        routes: [

          {

            distance: 1000,

            duration: 120,

            geometry: {

              coordinates: [
                [76, 30.002],
                [76, 30.01]
              ]
            }
          }
        ]
      })
    };
  };

  const options = {

    base: 'https://example.invalid',

    fetcher,

    now
  };

  const route = await getRoute(
    s, order.id, owner, options
  );

  assert.deepEqual(

    route.points,

    [
      [30.002, 76],
      [30.01, 76]
    ]
  );

  assert.equal(route.durationSeconds, 120);

  await getRoute(s, order.id, owner, options);

  assert.equal(calls, 1);
});