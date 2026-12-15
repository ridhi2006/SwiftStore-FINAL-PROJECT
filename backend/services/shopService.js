const { randomUUID } = require('node:crypto');

const {
  fail,
  text
} = require('../utils/validation');

function registerShop(state, body) {

  const name = text(body.name, 120);

  const neighborhood = text(body.neighborhood);

  const owner = text(body.owner, 120);

  const ownerEmail = text(
    body.ownerEmail, 200
  ).toLowerCase();

  const category = text(body.category, 60);

  const { lat, lng } = body;

  if (
    name.length < 2 ||
    neighborhood.length < 5 ||
    !owner ||
    !category ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)
  ) {
    fail('Enter actual shop and owner details.');
  }

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    fail('Enter valid shop coordinates.');
  }

  const existing = state.shops.find(
    s => s.ownerEmail === ownerEmail
  );

  if (existing) {
    fail(
      'A shop is already registered to this email.',
      409
    );
  }

  const shop = {
    id: randomUUID(),

    name,
    neighborhood,
    owner,
    ownerEmail,
    category,

    lat,
    lng,

    verified: true,

    rating: null,

    eta: 'Delivery estimate pending',

    banner: '🏪',

    image: '',

    description: '',

    createdAt: new Date().toISOString()
  };

  state.shops.push(shop);

  return shop;
}

module.exports = { registerShop };