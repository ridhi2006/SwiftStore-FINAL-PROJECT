const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createOrder,
  transition,
  assign,
  scores,
  updateRider
} = require('../services/orderService');

const { createStore } = require('../models/store');

const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');


// ========================================
// TEST FIXTURE
// ========================================

function fixture() {
  return {
    shops: [
      {
        id: 's',
        lat: 30,
        lng: 76,
        verified: true
      }
    ],

    products: [
      {
        id: 'p',
        shopId: 's',
        stock: 50,
        price: 10
      }
    ],

    riders: [
      {
        id: 'near',
        name: 'Near',
        lat: 30.001,
        lng: 76,
        available: true,
        capacity: 10,
        reliability: 5
      },
      {
        id: 'next',
        name: 'Next',
        lat: 30.01,
        lng: 76,
        available: true,
        capacity: 10,
        reliability: 4
      },
      {
        id: 'far',
        name: 'Far',
        lat: 31,
        lng: 76,
        available: true,
        capacity: 100,
        reliability: 5
      }
    ],

    orders: [],
    stockMovements: []
  };
}


// ========================================
// TEST USERS
// ========================================

const owner = {
  role: 'owner',
  shopId: 's'
};

const rider = id => ({
  role: 'rider',
  riderId: id
});


// ========================================
// ORDER BODY WITH DELIVERY COORDINATES
// ========================================

const orderBody = qty => ({
  name: 'Customer',
  phone: '1234567890',
  address: 'Test address',

  dropLocation: {
    lat: 30.002,
    lng: 76
  },

  shopId: 's',

  items: [
    {
      productId: 'p',
      qty
    }
  ]
});


// ========================================
// HELPER: CREATE, ACCEPT AND PACK ORDER
// ========================================

function pack(s, qty = 1) {
  const o = createOrder(s, orderBody(qty));

  transition(s, o.id, 'accept', owner);
  transition(s, o.id, 'pack', owner);

  return o;
}


// ========================================
// TEST 1: AUTOMATIC RIDER ASSIGNMENT
// ========================================

test(
  'pack auto assigns nearest eligible and repeated assign does not double reserve',
  () => {
    const s = fixture();
    const o = pack(s);

    assert.equal(o.riderId, 'near');
    assert.equal(o.status, 'ASSIGNED');

    assert.equal(
      s.riders[0].activeDeliveries,
      1
    );

    assign(s, o.id);

    assert.equal(
      s.riders[0].activeDeliveries,
      1
    );

    assert.equal(
      s.products[0].stock,
      49
    );
  }
);


// ========================================
// TEST 2: RIDER REJECTION AND REASSIGNMENT
// ========================================

test(
  'rejection reassigns without releasing stock; no rider leaves packed',
  () => {
    const s = fixture();
    const o = pack(s);

    transition(
      s,
      o.id,
      'riderReject',
      rider('near')
    );

    assert.equal(o.riderId, 'next');

    assert.equal(
      s.riders[0].activeDeliveries,
      0
    );

    assert.equal(
      s.products[0].stock,
      49
    );

    transition(
      s,
      o.id,
      'riderReject',
      rider('next')
    );

    assert.equal(o.status, 'PACKED');

    assert.equal(o.riderId, null);

    assert.equal(
      assign(s, o.id).rider,
      null
    );

    assert.deepEqual(
      o.rejectedRiderIds,
      ['near', 'next']
    );
  }
);


// ========================================
// TEST 3: OFFLINE RIDERS AND DISTANCE
// ========================================

test(
  'offline and outside radius are excluded, retry works after rider goes online',
  () => {
    const s = fixture();

    s.riders[0].available = false;
    s.riders[1].available = false;

    const o = pack(s);

    assert.equal(o.status, 'PACKED');

    assert.equal(
      scores(s, o.id).find(
        r => r.id === 'far'
      ).eligible,
      false
    );

    updateRider(s, 'near', {
      available: true
    });

    assert.equal(
      assign(s, o.id).rider.id,
      'near'
    );
  }
);


// ========================================
// TEST 4: RIDER CAPACITY AND FULL DELIVERY
// ========================================

test(
  'capacity is shared across active orders, and released on delivery',
  () => {
    const s = fixture();

    const o = pack(s, 8);
    const second = pack(s, 5);

    assert.equal(
      second.riderId,
      'next'
    );

    // Prevent delivery before pickup

    assert.throws(
      () => transition(
        s,
        o.id,
        'deliver',
        rider('near')
      ),
      /not allowed/
    );

    // Prevent another rider from accepting

    assert.throws(
      () => transition(
        s,
        o.id,
        'riderAccept',
        rider('next')
      ),
      /not assigned/
    );

    // Complete the delivery lifecycle

    const actions = [
      'riderAccept',
      'arrive',
      'pickup',
      'outForDelivery',
      'deliver'
    ];

    for (const action of actions) {
      transition(
        s,
        o.id,
        action,
        rider('near')
      );
    }

    assert.equal(
      o.status,
      'DELIVERED'
    );

    assert.equal(
      s.riders[0].activeDeliveries,
      0
    );

    assert.equal(
      s.products[0].stock,
      37
    );
  }
);


// ========================================
// TEST 5: ORDER REJECTION & STOCK RESTORE
// ========================================

test(
  'shop rejects before packing and restores stock only once',
  () => {
    const s = fixture();

    const o = createOrder(
      s,
      orderBody(2)
    );

    // Prevent another shop from accepting

    assert.throws(
      () => transition(
        s,
        o.id,
        'accept',
        {
          role: 'owner',
          shopId: 'other'
        }
      ),
      /not assigned/
    );

    transition(
      s,
      o.id,
      'reject',
      owner
    );

    assert.equal(
      s.products[0].stock,
      50
    );

    // Prevent duplicate stock restoration

    assert.throws(
      () => transition(
        s,
        o.id,
        'reject',
        owner
      ),
      /not allowed/
    );
  }
);


// ========================================
// TEST 6: CONCURRENT RIDER ASSIGNMENT
// ========================================

test(
  'concurrent packing does not overbook rider capacity',
  async () => {
    const dir = await fs.mkdtemp(
      path.join(os.tmpdir(), 'delivery-')
    );

    try {

      const store = await createStore({
        uri: '',
        filename: path.join(
          dir,
          'store.json'
        ),
        seedData: fixture()
      });

      const ids = await store.mutate(
        s => [1, 2].map(() => {

          const o = createOrder(
            s,
            orderBody(8)
          );

          transition(
            s,
            o.id,
            'accept',
            owner
          );

          return o.id;
        })
      );

      await Promise.all(
        ids.map(id =>
          store.mutate(s =>
            transition(
              s,
              id,
              'pack',
              owner
            )
          )
        )
      );

      const state = await store.read();

      assert.equal(
        new Set(
          state.orders.map(o => o.riderId)
        ).size,
        2
      );

    } finally {

      await fs.rm(dir, {
        recursive: true,
        force: true
      });
    }
  }
);