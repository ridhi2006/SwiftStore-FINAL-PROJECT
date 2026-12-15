const {
  randomUUID,
  createHash
} = require('node:crypto');

const {
  fail,
  shopFor
} = require('../utils/validation');

const {
  prepare,
  optionalOCR
} = require('../services/ocrService');

const {
  extractInvoice
} = require('../services/aiExtractionService');

const {
  matchProducts,
  fuzzySearch
} = require('../services/productMatchingService');

const {
  archiveBill
} = require('../services/billStorageService');

const {
  confirmInvoice,
  publishDraft
} = require('../services/stockUpdateService');

function makeInvoiceController(store, changed) {

  const getShop = req => req.params.shopId;

  const upload = async (req, res) => {

    const shopId = getShop(req);

    const state = await store.read();

    shopFor(state, shopId);

    if (!req.file)
      fail('Choose a bill to scan.');

    const fileHash = createHash('sha256')
      .update(req.file.buffer)
      .digest('hex');

    const old = state.invoices.find(
      i => i.shopId === shopId &&
           i.fileHash === fileHash
    );

    if (old)
      return res.json(old);

    const file = await prepare(req.file);

    const parsed = await extractInvoice(
      file,
      await optionalOCR(file)
    );

    const archiveKey = await archiveBill(
      shopId,
      fileHash,
      file
    );

    const invoice = await saveDraft(
      shopId,
      fileHash,
      parsed,
      false,
      archiveKey
    );

    res.status(201).json(invoice);
  };

  async function saveDraft(
    shopId,
    fileHash,
    parsed,
    sample,
    archiveKey = null
  ) {

    return store.mutate(state => {

      shopFor(state, shopId);

      const old = state.invoices.find(
        i => i.shopId === shopId &&
             i.fileHash === fileHash
      );

      if (old)
        return old;

      const invoice = {
        ...parsed,
        id: randomUUID(),
        shopId,
        fileHash,
        sample,
        archiveKey,
        status: 'REVIEW',
        createdAt: new Date().toISOString()
      };

      invoice.items = matchProducts(
        state,
        invoice,
        fuzzySearch
      );

      state.invoices.unshift(invoice);

      return invoice;
    });
  }

  return {

    upload,

    async history(req, res) {

      const state = await store.read();

      const shopId = getShop(req);

      shopFor(state, shopId);

      res.json(
        state.invoices.filter(
          i => i.shopId === shopId &&
               !i.sample
        )
      );
    },

    async get(req, res) {

      const state = await store.read();

      shopFor(state, getShop(req));

      const invoice = state.invoices.find(
        i => i.shopId === getShop(req) &&
             i.id === req.params.id &&
             !i.sample
      );

      if (!invoice)
        fail('Invoice not found.', 404);

      res.json(invoice);
    },

    async confirm(req, res) {

      const invoice = await store.mutate(
        state => confirmInvoice(
          state,
          getShop(req),
          req.params.id,
          req.body || {}
        )
      );

      changed();

      res.json(invoice);
    },

    async inventory(req, res) {

      const state = await store.read();

      const shopId = getShop(req);

      shopFor(state, shopId);

      res.json({

        products: state.products.filter(
          p => p.shopId === shopId
        ),

        drafts: state.productDrafts.filter(
          d => d.shopId === shopId
        ),

        movements: state.stockMovements
          .filter(m => m.shopId === shopId)
          .slice(-100)
          .reverse(),

        storage: store.mode
      });
    },

    async publish(req, res) {

      const draft = await store.mutate(
        state => publishDraft(
          state,
          getShop(req),
          req.params.id,
          req.body || {}
        )
      );

      changed();

      res.json(draft);
    }
  };
}

module.exports = {
  makeInvoiceController
};