const express = require('express');

const rateLimit = require('express-rate-limit');

const upload = require(
  '../middleware/uploadMiddleware'
);

const {
  makeInvoiceController
} = require('../controllers/invoiceController');

module.exports = (store, changed) => {

  const router = express.Router();

  const c = makeInvoiceController(
    store,
    changed
  );

  const limit = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false
  });

  router.post(
    '/:shopId/upload',
    limit,
    upload,
    c.upload
  );

  router.get(
    '/:shopId/history',
    c.history
  );

  router.get(
    '/:shopId/:id',
    c.get
  );

  router.post(
    '/:shopId/:id/confirm',
    c.confirm
  );

  return router;
};