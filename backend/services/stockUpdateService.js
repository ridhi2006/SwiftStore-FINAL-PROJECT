const { randomUUID } = require('node:crypto');
const { fail, text, normalize, money, shopFor } = require('../utils/validation');
const { duplicate } = require('../utils/duplicateDetector');
const { toUnits } = require('../utils/unitConverter');
function confirmInvoice(state, shopId, id, body) {
  shopFor(state, shopId);
  const invoice = state.invoices.find(x => x.id === id && x.shopId === shopId);
  if (!invoice || invoice.sample)
  fail('Invoice not found.', 404);
  if (invoice.status === 'CONFIRMED') return invoice; // safe retries
  if (body.received !== true) fail('Confirm goods have physically arrived.');
  const supplier = text(body.supplier), invoiceNumber = text(body.invoiceNumber), invoiceDate = text(body.invoiceDate, 10), gstin = text(body.gstin, 20).toUpperCase();
  if (!supplier || !invoiceNumber || !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) || !Number.isFinite(Date.parse(invoiceDate)) || new Date(invoiceDate).toISOString().slice(0,10) !== invoiceDate) fail('Enter supplier, invoice number and valid invoice date.');
  const candidate = { ...invoice, supplier, invoiceNumber, invoiceDate, gstin };
  if (duplicate(state, candidate)) fail('This purchase invoice has already been confirmed.', 409);
  if (!Array.isArray(body.items) || body.items.length !== invoice.items.length) fail('Review every invoice line.');
  const seen = new Set();
  const rows = body.items.map(row => {
    const original = invoice.items.find(i => i.id === row.id);
    if (!original || seen.has(row.id)) fail('Invalid or duplicate invoice line.');
    seen.add(row.id);
    if (row.action === 'skip') return { ...original, action: 'skip' };
    const quantity = row.quantity, unitsPerPack = row.unitsPerPack;
    const units = toUnits(quantity, unitsPerPack);
    const purchasePrice = row.purchasePrice == null ? null : row.purchasePrice;
    if (purchasePrice !== null && !money(purchasePrice)) fail('Invalid purchase price.');
    const product = state.products.find(p => p.id === row.productId && p.shopId === shopId);
    if (row.action === 'match' && !product) fail('Select a product belonging to your shop.');
    if (row.action === 'draft' && (!text(row.name) || !text(row.packSize))) fail('New products need a name and pack size.');
    if (!['match','draft'].includes(row.action)) fail('Choose a product, draft or skip.');
    return { ...original, action: row.action, productId: row.action === 'match' ? product.id : null, name: text(row.name) || original.name, packSize: text(row.packSize), quantity, unitsPerPack, units, purchasePrice, remember: row.remember === true };
  });
  if (rows.every(r => r.action === 'skip')) fail('At least one received line must be included.');
  for (const row of rows) {
    if (row.action === 'skip') continue;
    if (row.action === 'draft') {
      const draft = { id: randomUUID(), shopId, invoiceId: id, name: row.name, unit: row.packSize, stock: row.units, purchasePrice: row.purchasePrice === null ? null : row.purchasePrice / row.unitsPerPack, status: 'PENDING' };
      state.productDrafts.push(draft); row.draftId = draft.id; continue;
    }
    const p = state.products.find(p => p.id === row.productId);
    if (!Number.isSafeInteger(p.stock + row.units)) fail('Stock limit exceeded.');
    p.stock += row.units;
    if (row.purchasePrice !== null) p.lastPurchaseCost = row.purchasePrice / row.unitsPerPack;
    state.stockMovements.push({ id: randomUUID(), shopId, productId: p.id, invoiceId: id, delta: row.units, type: 'PURCHASE', at: new Date().toISOString() });
    if (row.remember) {
      const alias = { shopId, supplier: normalize(gstin || supplier), name: normalize(invoice.items.find(i=>i.id===row.id).name), pack: normalize(invoice.items.find(i=>i.id===row.id).packSize), productId: p.id };
      state.productAliases = state.productAliases.filter(a => !(a.shopId === alias.shopId && a.supplier === alias.supplier && a.name === alias.name && a.pack === alias.pack));
      state.productAliases.push(alias);
    }
  }
  Object.assign(invoice, candidate, { items: rows, status: 'CONFIRMED', confirmedAt: new Date().toISOString() });
  return invoice;
}
function publishDraft(state, shopId, id, body) {
  shopFor(state, shopId);
  const draft = state.productDrafts.find(d => d.id === id && d.shopId === shopId);
  if (!draft) fail('Product draft not found.',404);
  if (draft.status === 'PUBLISHED') return draft;
  const name = text(body.name), unit = text(body.unit), category = text(body.category,60);
  if (!name || !unit || !category || !money(body.price) || body.price <= 0 || !money(body.mrp) || body.mrp < body.price) fail('Enter product name, pack size, category and valid selling price/MRP.');
  if (state.products.some(p => p.shopId === shopId && normalize(p.name) === normalize(name) && normalize(p.unit) === normalize(unit))) fail('Product already exists; review this draft before publishing.',409);
  const product = { id: randomUUID(), shopId, name, unit, category, price: body.price, mrp: body.mrp, stock: draft.stock, emoji: '📦', image: '', lastPurchaseCost: draft.purchasePrice };
  state.products.push(product);
  state.stockMovements.push({ id: randomUUID(), shopId, productId: product.id, invoiceId: draft.invoiceId, delta: draft.stock, type: 'PURCHASE_DRAFT_PUBLISHED', at: new Date().toISOString() });
  Object.assign(draft, { status: 'PUBLISHED', productId: product.id });
  return draft;
}
module.exports = { confirmInvoice, publishDraft };
