const { normalize } = require('../utils/validation');
function matchProducts(state, invoice, fuzzySearch) {
  const products = state.products.filter(p => p.shopId === invoice.shopId);
  return invoice.items.map(item => {
    const alias = state.productAliases.find(a => a.shopId === invoice.shopId && a.supplier === normalize(invoice.gstin || invoice.supplier) && a.name === normalize(item.name) && a.pack === normalize(item.packSize));
    const exact = products.filter(p => (item.barcode && p.barcode === item.barcode) || (normalize(p.name) === normalize(item.name) && normalize(p.unit) === normalize(item.packSize)) || p.id === alias?.productId);
    if (exact.length === 1) return { ...item, suggestedProductId: exact[0].id, matchType: 'exact' };
    const ranked = fuzzySearch ? fuzzySearch(products, `${item.name} ${item.packSize || ''}`) : [];
    return { ...item, suggestedProductId: ranked[0]?.id || null, matchType: ranked.length ? 'suggested' : 'unmatched' };
  });
}
function fuzzySearch(products, query) {
  const Fuse = require('fuse.js');
  return new Fuse(products.map(p => ({ ...p, search: `${p.name} ${p.unit}` })), { keys: ['search'], threshold: 0.42, includeScore: true }).search(query, { limit: 3 }).map(x => x.item);
}
module.exports = { matchProducts, fuzzySearch };
