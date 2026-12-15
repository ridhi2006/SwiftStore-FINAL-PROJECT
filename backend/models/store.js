const fs = require('node:fs/promises');
const path = require('node:path');
const seed = require('../data/seed.json');
const { randomUUID } = require('node:crypto');

const copy = value => structuredClone(value);

const initial = (seedData = seed) => ({
  _id: 'swiftstore-demo',
  revision: 0,
  ...copy(seedData)
});

async function createStore({
  uri = process.env.MONGODB_URI,
  filename = path.join(__dirname, '../runtime/store.json'),
  seedData = seed
} = {}) {

  if (uri) {
    const { MongoClient } = require('mongodb');

    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000
    });

    await client.connect();

    const collection = client
      .db(process.env.MONGODB_DB || 'swiftstore')
      .collection('demo_state');

    await collection.updateOne(
      { _id: 'swiftstore-demo' },
      { $setOnInsert: initial(seedData) },
      { upsert: true }
    );

    const read = () =>
      collection.findOne({ _id: 'swiftstore-demo' });

    return {
      mode: 'mongodb',

      read,

      close: () => client.close(),

      async mutate(fn) {
        for (let attempt = 0; attempt < 12; attempt++) {

          const state = await read();
          const revision = state.revision;

          const result = fn(state);

          state.revision++;

          const saved = await collection.replaceOne(
            {
              _id: state._id,
              revision
            },
            state
          );

          if (saved.modifiedCount === 1)
            return result;
        }

        throw Object.assign(
          new Error('Inventory is busy. Please retry.'),
          { status: 409 }
        );
      }
    };
  }

  await fs.mkdir(path.dirname(filename), {
    recursive: true
  });

  try {
    await fs.writeFile(
      filename,
      JSON.stringify(initial(seedData)),
      {
        flag: 'wx',
        mode: 0o600
      }
    );
  } catch (e) {
    if (e.code !== 'EEXIST')
      throw e;
  }

  let queue = Promise.resolve();

  const read = async () =>
    JSON.parse(await fs.readFile(filename, 'utf8'));

  return {
    mode: 'local-file',

    read,

    close: async () => {},

    mutate(fn) {
      const job = queue.then(async () => {

        const state = await read();
        const result = fn(state);

        state.revision++;

        const temp =
          `${filename}.${randomUUID()}.tmp`;

        try {
          await fs.writeFile(
            temp,
            JSON.stringify(state),
            { mode: 0o600 }
          );

          await fs.rename(temp, filename);

        } finally {
          await fs.rm(temp, { force: true });
        }

        return result;
      });

      queue = job.catch(() => {});

      return job;
    }
  };
}

module.exports = {
  createStore,
  initial
};