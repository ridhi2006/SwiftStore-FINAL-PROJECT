import React from 'react';
import { SmartInventory } from '../features/inventory/SmartInventory.jsx';
import { api } from '../services/api.js';
import { rupees } from '../app/state.js';
import { status, action, placeholder } from '../components/ui.jsx';
function orderItems(o,products) {
  return o.items.map(item => {
    const p = products.find(x => x.id === item.productId);
    return (<React.Fragment key={item.productId}>
      <span className="order-product-chip">
        {p?.name||'Product'} × {item.qty}
      </span>
     </React.Fragment>);
  });
}
export async function ownerPage() {
  const user = api.session();
  const shop = await api.getShop(user.shopId);
  const orders = await api.getOrders({shopId:user.shopId});
  const products = await api.getProducts(user.shopId);

  if (!shop) {

  return placeholder(

    'Shop not found',

    'Your previous shop may have been archived. Sign out and register your actual shop.'

  );
}

  const delivered = orders.filter(o => o.status === 'DELIVERED');
  const revenue = delivered.reduce((n,o)=>n+o.total,0);

  return <OwnerPage shop={shop} orders={orders} products={products} revenue={revenue} />;
}

export function OwnerPage({ shop, orders, products, revenue }) {
  return (<>
    <main className="container section dashboard-page">
      <div className="page-header">
        <span className="overline">SHOP OWNER PORTAL</span>
        <h1>{shop.name} dashboard</h1>
        <p>
  <b>Shop ID: {shop.id}</b> · {shop.neighborhood}
</p>

<a
  className="btn btn-outline"
  href={'#/shop/' + encodeURIComponent(shop.id)}
  target="_blank"
  rel="noopener noreferrer"
>
  View this shop on customer side ↗
</a>
        <p>Receive customer orders and control packing.</p>
      </div>

      <div className="dashboard-metrics">
        <div className="metric-card">
          <small>Total orders</small>
          <h2>{orders.length}</h2>
        </div>
        <div className="metric-card">
          <small>Active orders</small>
          <h2>{orders.filter(o =>
            !['REJECTED','DELIVERED'].includes(o.status)
          ).length}</h2>
        </div>
        <div className="metric-card">
          <small>Completed COD orders</small>
          <h2>{rupees(revenue)}</h2>
        </div>
      </div>

      <SmartInventory key={shop.id} shopId={shop.id} products={products} />

      <section className="section">
        <h2>Incoming order queue</h2>

        {orders.length ? (<>
          <div className="order-list">
            {orders.map(o=>(<React.Fragment key={o.id}>
              <article className="panel owner-order-card">
                <div className="order-top">
                  <div>
                    <h3>Order {o.id}</h3>
                    <p>{o.name} • {o.address}</p>
                  </div>
                  {status(o.status)}
                </div>

                <div className="order-items">
                  {orderItems(o,products)}
                </div>

                <p><b>{rupees(o.total)}</b> • {o.payment}</p>

                <div className="order-actions">
                {o.status === 'PLACED' && <>

  {action(
    'Accept order',
    'transition',
    {
      'data-id': o.id,
      'data-step': 'accept'
    }
  )}

  {action(
    'Reject',
    'transition',
    {
      'data-id': o.id,
      'data-step': 'reject'
    },
    'btn btn-outline'
  )}

</>}

{o.status === 'ACCEPTED' &&

  action(
    'Mark as packed & assign rider',
    'transition',
    {
      'data-id': o.id,
      'data-step': 'pack'
    }
  )
}

{o.status === 'PACKED' && <>

  <p>Waiting for an eligible delivery rider.</p>

  {action(
    'Retry rider assignment',
    'dispatch',
    {
      'data-id': o.id
    }
  )}

</>}

                  {o.status === 'ACCEPTED'
                    ? action('✓ Mark as packed','transition',
                        { 'data-id': o.id, 'data-step': "pack" })
                    : ''}

                  {o.status === 'PACKED'
                    ? action('⚡ Assign best rider','dispatch',
                        { 'data-id': o.id })
                    : ''}

                  {o.riderId ? (<>
                    <a className="btn btn-outline btn-small" href={"#/track/" + (o.id)}>
                      View order →
                    </a>
                   </>) : ''}
                </div>
              </article>
             </React.Fragment>))}
          </div>
         </>) : placeholder(
          'No orders received',
          'Place a customer order and return here.'
        )}
      </section>
    </main>
   </>);
}
