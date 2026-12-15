const fs = require('node:fs/promises');
const path = require('node:path');

const {
  createStore
} = require('../models/store');

const seed = require('../tests/fixtures/seed.json');

const seedShops = new Map(
  seed.shops.map(s => [s.id, s.name])
);

const seedProducts = new Map(
  seed.products.map(p => [p.id, p.shopId])
);

function plan(state) {

  const ids = new Set(
    state.shops
      .filter(s => seedShops.get(s.id) === s.name)
      .map(s => s.id)
  );

  const fields = [
    'shops',
    'products',
    'orders',
    'invoices',
    'productDrafts',
    'productAliases',
    'stockMovements'
  ];

  const archived = Object.fromEntries(

    fields.map(key => [

      key,

      (state[key] || []).filter(x =>
        ids.has(
          key === 'shops' ? x.id : x.shopId
        )
      )

    ])

  );

  const unmatchedSeedIds = state.shops.filter(
    s => seedShops.has(s.id) && !ids.has(s.id)
  );

  const sampleInvoices = state.invoices.filter(
    i => i.sample && !ids.has(i.shopId)
  );

  const strayProducts = state.products.filter(
    p => seedProducts.get(p.id) === p.shopId &&
         !ids.has(p.shopId)
  );

  return {
    archived,
    unmatchedSeedIds,
    sampleInvoices,
    strayProducts
  };
}

function applyPlan(state, result) {

  for (const [key, rows] of Object.entries(
    result.archived
  )) {

    const remove = new Set(rows);

    state[key] = state[key].filter(
      x => !remove.has(x)
    );
  }

  const active = new Set(

    state.orders

      .filter(o =>
        !['DELIVERED', 'REJECTED'].includes(o.status)
      )

      .map(o => o.riderId)

  );

  for (const r of state.riders) {

    if (
      !active.has(r.id) &&
      result.archived.orders.some(
        o => o.riderId === r.id
      )
    ) {
      r.activeDeliveries = 0;
    }
  }
}

async function main() {

  require('dotenv').config();

  if (!process.env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is required.'
    );
  }

  const store = await createStore();

  try {

    const snapshot = await store.read();

    const result = plan(snapshot);

    console.log(
      'Records to archive:',
      Object.fromEntries(
        Object.entries(result.archived).map(
          ([k, v]) => [k, v.length]
        )
      )
    );

    console.log(
      'Conflicting shop IDs:',
      result.unmatchedSeedIds.map(s => s.id)
    );

    console.log(
      'Sample invoices on other shops:',
      result.sampleInvoices.map(i => i.id)
    );

    console.log(
      'Seed products on unrecognized shops:',
      result.strayProducts.map(p => p.id)
    );

    if (!process.argv.includes('--apply')) {

      console.log(
        'Dry run only. No records changed.'
      );

      return;
    }

    if (
      result.unmatchedSeedIds.length ||
      result.strayProducts.length ||
      result.sampleInvoices.length
    ) {
      throw new Error(
        'Ambiguous data detected. Review manually.'
      );
    }

    if (!result.archived.shops.length) {

      console.log('No original mock shops found.');

      return;
    }

    const dir = path.join(
      __dirname,
      '../runtime/backups'
    );

    await fs.mkdir(dir, {
      recursive: true
    });

    const backup = path.join(
      dir,
      `before-mock-removal-${Date.now()}.json`
    );

    await fs.writeFile(
      backup,
      JSON.stringify(snapshot, null, 2),
      {
        flag: 'wx',
        mode: 0o600
      }
    );

    await store.mutate(state => {

      if (state.revision !== snapshot.revision) {

        throw new Error(
          'Database changed. Stop backend and retry.'
        );
      }

      applyPlan(state, plan(state));
    });

    console.log(
      'Mock shops and associated records removed.'
    );

    console.log(
      'Database backup:',
      backup
    );

  } finally {

    await store.close();
  }
}

if (require.main === module) {

  main().catch(e => {

    console.error(e.message);

    process.exitCode = 1;
  });
}

module.exports = {
  plan,
  applyPlan
};