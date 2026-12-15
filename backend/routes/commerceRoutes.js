const express = require('express');

const orders = require('../services/orderService');

const {
  getRoute
} = require('../services/routingService');

module.exports = (store, changed, auth) => {
  const router = express.Router();
  const ownerOf = (user, order) => user?.role === 'OWNER' && user.shopIds.includes(order.shopId);
  const canRead = (user, order) => ownerOf(user, order) ||
    (user?.role === 'CUSTOMER' && order.customerId === user.id) ||
    (user?.role === 'RIDER' && user.riderId && order.riderId === user.riderId);
  const actor = (user, order) => ({
    email: user.email, role: user.role.toLowerCase(),
    shopId: ownerOf(user, order) ? order.shopId : null, riderId: user.riderId
  });

  router.get('/state', async (req, res) => {
    const session = await auth.verifySession(req.headers.cookie);
    const user = session?.user;
    const state = await store.read();
    const visible = state.orders.filter(order => canRead(user, order));
    const riders = state.riders.filter(rider => rider.id === user?.riderId ||
      visible.some(order => order.riderId === rider.id));
    res.set('Cache-Control', 'private, no-store').json({
      shops: state.shops.map(({ownerEmail, ...shop}) => shop),
      products: state.products.map(({lastPurchaseCost, ...product}) => product),
      orders: visible, riders
    });
  });

  router.use(auth.authenticate);
  router.post('/orders', auth.allowRoles('CUSTOMER'), async (req, res) => {
    const result = await store.mutate(s => {
      const order = orders.createOrder(s, {...req.body, customerEmail: req.user.email});
      order.customerId = req.user.id;
      return order;
    });
    changed();
    res.status(201).json(result);
  });

  router.use('/orders/:id', auth.createOrderGuard(async id =>
    (await store.read()).orders.find(order => order.id === id)));

  router.post('/orders/:id/transition', async (req, res) => {
    const result = await store.mutate(s => orders.transition(s, req.params.id,
      req.body?.action, actor(req.user, req.authorizedOrder)));
    changed();
    res.json(result);
  });
  router.post('/orders/:id/assign', auth.allowRoles('OWNER'), async (req, res) => {
    const result = await store.mutate(s => orders.assign(s, req.params.id));
    changed();
    res.json(result);
  });
  router.get('/orders/:id/scores', auth.allowRoles('OWNER'), async (req, res) => {
    res.json(orders.scores(await store.read(), req.params.id));
  });
  router.post('/orders/:id/route', async (req, res) => {
    res.json(await getRoute(await store.read(), req.params.id, actor(req.user, req.authorizedOrder)));
  });
  router.patch('/riders/:id', auth.allowRoles('RIDER'), async (req, res) => {
    if (req.user.riderId !== req.params.id) return res.sendStatus(403);
    const result = await store.mutate(s => orders.updateRider(s, req.params.id, req.body));
    changed();
    res.json(result);
  });
  return router;
};
