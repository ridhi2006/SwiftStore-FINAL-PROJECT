const { test } = require('node:test');

const assert = require('node:assert/strict');

const {
  initial
} = require('../models/store');

const {
  registerShop
} = require('../services/shopService');

const {
  plan,
  applyPlan
} = require('../scripts/remove-mock-data');

const seed = require('./fixtures/seed.json');

const {
  confirmInvoice,
  publishDraft
} = require('../services/stockUpdateService');

const shopData = {

  name: 'Actual Test Shop',

  neighborhood: 'Test Road, Test City',

  owner: 'Test Owner',

  ownerEmail: 'test@example.com',

  category: 'Groceries',

  lat: 30.1,

  lng: 76.2

};

test('New runtime has no mock shops or products', () => {

  const state = initial();

  assert.equal(state.shops.length, 0);

  assert.equal(state.products.length, 0);

  const shop = registerShop(state, shopData);

  assert.equal(state.shops[0].id, shop.id);

  assert.equal(state.products.length, 0);

  assert.throws(

    () => registerShop(state, shopData),

    /already registered/

  );
});

test('Cleanup preserves registered shops', () => {

  const state = initial(seed);

  const realShop = registerShop(
    state,
    shopData
  );

  state.products.push({

    id: 'actual-product',

    shopId: realShop.id,

    stock: 5

  });

  const result = plan(state);

  applyPlan(state, result);

  assert.equal(state.shops.length, 1);

  assert.equal(

    state.products[0].shopId,

    realShop.id

  );
});

test('Real invoice creates and publishes products', () => {

  const state = initial();

  const shop = registerShop(state, shopData);

  state.invoices.push({

    id: 'real-invoice',

    shopId: shop.id,

    fileHash: 'test-hash',

    status: 'REVIEW',

    items: [
      {
        id: 'line',
        name: 'Apple'
      }
    ]

  });

  confirmInvoice(

    state,

    shop.id,

    'real-invoice',

    {

      received: true,

      supplier: 'Actual Supplier',

      invoiceNumber: 'A1',

      invoiceDate: '2026-11-24',

      items: [

        {
          id: 'line',

          action: 'draft',

          name: 'Apple',

          packSize: '1 pc',

          quantity: 10,

          unitsPerPack: 1,

          purchasePrice: 2
        }

      ]
    }
  );

  assert.equal(state.products.length, 0);

  publishDraft(

    state,

    shop.id,

    state.productDrafts[0].id,

    {

      name: 'Apple',

      unit: '1 pc',

      category: 'Fruits',

      price: 4,

      mrp: 5

    }
  );

  assert.equal(state.products[0].stock, 10);

  assert.equal(state.products[0].shopId, shop.id);
});