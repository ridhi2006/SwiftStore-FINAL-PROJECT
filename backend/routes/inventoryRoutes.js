const express = require('express');
const { makeInvoiceController } = require('../controllers/invoiceController');
module.exports = (store, changed) => {
  const router=express.Router(), c=makeInvoiceController(store,changed);
  router.get('/:shopId',c.inventory);
  router.post('/:shopId/drafts/:id/publish',c.publish);
  return router;
};
