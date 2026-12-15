import React from 'react';
import { api } from '../services/api.js';
import { rupees } from '../app/state.js';
import { status, placeholder } from '../components/ui.jsx';

export async function ordersPage() {
  const user = api.session();

  const orders = await api.getOrders({
    customerEmail:user.email
  });

  const cards = await Promise.all(orders.map(async o => {
    const shop = await api.getShop(o.shopId);

    return (<React.Fragment key={o.id}>
      <article className="order-list-card">
        <div>
          <h3>{shop?.name}</h3>
          <small>{o.id} • {new Date(o.createdAt).toLocaleString()}</small>
          <p>{status(o.status)}</p>
        </div>
        <div>
          <b>{rupees(o.total)}</b>
          <br />
          <a className="btn btn-outline btn-small" href={"#/track/" + (o.id)}>
            Track order →
          </a>
        </div>
      </article>
     </React.Fragment>);
  }));

  return <OrdersPage orders={orders} cards={cards} />;
}

export function OrdersPage({ orders, cards }) {
  return (<>
    <main className="container section">
      <div className="page-header">
        <span className="overline">CUSTOMER DASHBOARD</span>
        <h1>My orders</h1>
        <p>Track every order you've placed.</p>
      </div>

      {orders.length
        ? (<> <div className="order-list">{cards}</div> </>)
        : placeholder('No orders yet','Order from a nearby shop.')}
    </main>
   </>);
}
