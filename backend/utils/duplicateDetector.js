const { normalize } = require('./validation');
const identity = invoice => {
  const supplier = normalize(invoice.gstin || invoice.supplier);
  const number = normalize(invoice.invoiceNumber);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(invoice.invoiceDate || '') ? invoice.invoiceDate : '';
  const year = date ? Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0) : '';
  return supplier && number ? `${supplier}:${number}:${year}` : null;
};
function duplicate(state, invoice) {
  const id = identity(invoice);
  const nameId = identity({...invoice,gstin:""});
  return state.invoices.find(x => x.shopId === invoice.shopId && x.id !== invoice.id && x.status === 'CONFIRMED' && (x.fileHash === invoice.fileHash || (id && identity(x) === id) || (nameId && identity({...x,gstin:""}) === nameId)));
}
module.exports = { identity, duplicate };
