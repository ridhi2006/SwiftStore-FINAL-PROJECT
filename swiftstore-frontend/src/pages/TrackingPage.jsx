import React from 'react';

import LiveDeliveryMap from
  '../features/tracking/LiveDeliveryMap.jsx';

import { api } from '../services/api.js';

import {
  label,
  rupees
} from '../app/state.js';

import {
  status,
  placeholder
} from '../components/ui.jsx';


export async function tracking(id) {

  const o = await api.getOrder(id);

  if (!o) {

    return placeholder(

      'Order not found',

      'Check the order number.'

    );
  }

  const user = api.session();

  const allowed = user && (

    (
      user.role === 'customer' &&
      user.email === o.customerEmail
    ) ||

    (
      user.role === 'owner' &&
      user.shopId === o.shopId
    ) ||

    (
      user.role === 'rider' &&
      user.riderId === o.riderId
    )
  );

  if (!allowed) {

    return placeholder(

      'Order not available',

      'This order is not assigned to your dashboard.'

    );
  }

  const shop = await api.getShop(o.shopId);

  const riders = await api.getRiders();

  const rider = riders.find(
    x => x.id === o.riderId
  );

  const steps = [

    'PLACED',

    'ACCEPTED',

    'PACKED',

    'ASSIGNED',

    'RIDER_ACCEPTED',

    'ARRIVED_AT_PICKUP',

    'PICKED_UP',

    'OUT_FOR_DELIVERY',

    'DELIVERED'

  ];

  const current = steps.indexOf(o.status);

  return (

    <TrackingPage

      o={o}

      shop={shop}

      rider={rider}

      steps={steps}

      current={current}

    />

  );
}


export function TrackingPage({

  o,

  shop,

  rider,

  steps,

  current

}) {

  return (

    <main className="container section">

      <div className="page-header">

        <span className="overline">

          LIVE ORDER STATUS • DEMO

        </span>

        <h1>Track order {o.id}</h1>

        <p>

          {shop?.name || 'Shop'} → {o.address}

        </p>

      </div>


      {/* LIVE ROAD MAP */}

      {o.status !== 'REJECTED' && (

        <LiveDeliveryMap

          key={o.id}

          shop={shop}

          rider={rider}

          order={o}

        />

      )}


      <div className="tracking-layout">

        <section className="panel tracking-main">

          <h2>{status(o.status)}</h2>

          <p>

            Order total:

            {' '}<b>{rupees(o.total)}</b>

            {' • '}

            {o.payment === 'ONLINE'

              ? 'Online (demo)'

              : 'Cash on Delivery'}

          </p>


          {o.status === 'REJECTED'

            ? (

              <p>

                Shop rejected the order.
                Stock restored.

              </p>

            )

            : (

              <div className="tracking-steps">

                {steps.map((step, i) => (

                  <div

                    key={step}

                    className={

                      'tracking-step ' +

                      (i <= current
                        ? 'done'
                        : '') +

                      (i === current
                        ? ' tracking-current'
                        : '')

                    }

                  >

                    <span className="step-icon">

                      {i < current ||
                       o.status === 'DELIVERED'

                        ? '✓'

                        : i + 1}

                    </span>

                    <div>

                      <b>{label[step]}</b>

                      <small>

                        {i <= current
                          ? 'Updated'
                          : 'Pending'}

                      </small>

                    </div>

                  </div>

                ))}

              </div>

            )}

        </section>


        {/* DELIVERY INFORMATION */}

        <aside className="panel tracking-side">

          <h2>Delivery details</h2>

          <p>🏪 {shop?.name || 'Shop'}</p>

          <p>

            🛵 {

              rider

                ? rider.name

                : 'Rider not assigned yet'

            }

          </p>

          <p>📍 {o.address}</p>

          <p>

            Order status and shared GPS updates
            are synchronized with MongoDB.

          </p>

          <a

            href={

              api.session()?.role === 'owner'

                ? '#/owner'

                : api.session()?.role === 'rider'

                  ? '#/rider'

                  : '#/orders'

            }

            className="btn btn-outline"

          >

            Back to dashboard

          </a>

        </aside>

      </div>

    </main>

  );
}