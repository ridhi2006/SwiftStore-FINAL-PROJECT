function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }
const text = (v, limit = 200) => typeof v === 'string' ? v.trim().slice(0, limit) : '';
const normalize = v => text(v).toLowerCase().replace(/[^a-z0-9]/g, '');
const integer = (v, max = 1000000) => Number.isSafeInteger(v) && v > 0 && v <= max;
const money = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000000;
const shopFor = (state, id) => state.shops.find(s => s.id === id) || fail('Shop not found.', 404);
module.exports = { fail, text, normalize, integer, money, shopFor };
