import React from 'react';

import LiveDeliveryMap from
  '../features/tracking/LiveDeliveryMap.jsx';

import RiderLocationControl from
  '../features/tracking/RiderLocationControl.jsx';

import { api } from '../services/api.js';

import {

  status,

  action,

  placeholder

} from '../components/ui.jsx';

const ACTIVE_STATUSES = [

  'ASSIGNED',

  'RIDER_ACCEPTED',

  'ARRIVED_AT_PICKUP',

  'PICKED_UP',

  'OUT_FOR_DELIVERY'

];

const MAP_STATUSES = [

  'RIDER_ACCEPTED',

  'ARRIVED_AT_PICKUP',

  'PICKED_UP',

  'OUT_FOR_DELIVERY'

];


export async function riderPage() {

  const user = api.session();

  if (user?.role !== 'rider') {

    return placeholder(

      'Login required',

      'Sign in as a delivery partner.'

    );
  }

  const riders = await api.getRiders();

  const rider = riders.find(
    x => x.id === user.riderId
  );

  if (!rider) {

    return placeholder(

      'Rider not found',

      'Use demo rider login.'

    );
  }

  const orders = await api.getOrders({

    riderId: user.riderId

  });

  const cards = await Promise.all(

    orders.map(async o => {

      const shop = await api.getShop(o.shopId);

      return (

        <article

          key={o.id}

          className="panel owner-order-card"

        >

          <div className="order-top">

            <div>

              <h3>Order {o.id}</h3>

              <p>

                🏪 Pickup: {

                  shop?.name || 'Shop unavailable'

                }

              </p>

              <p>

                📍 {shop?.neighborhood}

              </p>

              <p>

                🏠 Drop: {o.address}

              </p>

            </div>

            {status(o.status)}

          </div>


          <p>

            Customer: {o.name} • {o.phone}

          </p>

          <p>

            Payment: {o.payment} · ₹{o.total}

          </p>


          {/* DELIVERY MESSAGES */}

          {o.status === 'ASSIGNED' && (

            <div className="gps-control">

              🛵 New delivery request received!
              Accept to get started.

            </div>

          )}

          {o.status === 'DELIVERED' && (

            <div className="gps-control">

              ✓ Delivery completed successfully.

            </div>

          )}


          {/* LIVE MAP */}

          {shop && MAP_STATUSES.includes(o.status) && (

            <LiveDeliveryMap

              shop={shop}

              rider={rider}

              order={o}

            />

          )}


          {/* DELIVERY ACTIONS */}

          <div className="order-actions">

            {o.status === 'ASSIGNED' && (

              <>

                {action(

                  'Accept delivery',

                  'transition',

                  {

                    'data-id': o.id,

                    'data-step': 'riderAccept'

                  }

                )}

                {action(

                  'Reject delivery',

                  'transition',

                  {

                    'data-id': o.id,

                    'data-step': 'riderReject'

                  },

                  'btn btn-outline'

                )}

              </>

            )}


            {o.status === 'RIDER_ACCEPTED' &&

              action(

                'Arrived at shop',

                'transition',

                {

                  'data-id': o.id,

                  'data-step': 'arrive'

                }

              )

            }


            {o.status === 'ARRIVED_AT_PICKUP' &&

              action(

                'Confirm pickup',

                'transition',

                {

                  'data-id': o.id,

                  'data-step': 'pickup'

                }

              )

            }


            {o.status === 'PICKED_UP' &&

              action(

                'Start delivery',

                'transition',

                {

                  'data-id': o.id,

                  'data-step': 'outForDelivery'

                }

              )

            }


            {o.status === 'OUT_FOR_DELIVERY' &&

              action(

                o.payment === 'COD'

                  ? 'Confirm cash collected & delivered'

                  : 'Mark delivered',

                'transition',

                {

                  'data-id': o.id,

                  'data-step': 'deliver'

                }

              )

            }


            <a

              className="btn btn-outline btn-small"

              href={'#/track/' + encodeURIComponent(o.id)}

            >

              View tracking

            </a>

          </div>

        </article>

      );
    })

  );

  return (

    <RiderPage

      key={rider.id}

      rider={rider}

      orders={orders}

      cards={cards}

    />

  );
}


// MAIN RIDER DASHBOARD

export function RiderPage({

  rider,

  orders,

  cards

}) {

  return (

    <main className="container section dashboard-page">

      <div className="page-header">

        <span className="overline">

          DELIVERY PARTNER PORTAL

        </span>

        <h1>Hello, {rider.name} 🛵</h1>

        <p>

          Assigned deliveries and order status actions.

        </p>


        <div className="map-status">

          <span

            className={

              rider.available

                ? 'live-dot'

                : 'offline-dot'

            }

          />

          {rider.available

            ? 'Online — available for assignment'

            : 'Offline — no new assignments'}

        </div>


        <div className="order-actions">

          {action(

            rider.available

              ? 'Go offline'

              : 'Go online',

            'rider-availability',

            {

              'data-online': String(!rider.available)

            },

            'btn btn-outline'

          )}

          {action(

            'Update my GPS location',

            'rider-location',

            {},

            'btn btn-outline'

          )}

        </div>


        <p>

          {rider.locationUpdatedAt

            ? `Location updated ${
                new Date(
                  rider.locationUpdatedAt
                ).toLocaleString()
              }`

            : 'Using saved demo location until GPS is updated.'}

        </p>

      </div>


      {/* CONTINUOUS GPS SHARING */}

      <RiderLocationControl

        key={rider.id}

        orders={orders}

      />


      {/* DASHBOARD METRICS */}

      <div className="dashboard-metrics">

        <div className="metric-card">

          <small>Active deliveries</small>

          <h2>

            {

              orders.filter(

                o => ACTIVE_STATUSES.includes(o.status)

              ).length

            }

          </h2>

        </div>


        <div className="metric-card">

          <small>Completed deliveries</small>

          <h2>

            {

              orders.filter(

                o => o.status === 'DELIVERED'

              ).length

            }

          </h2>

        </div>


        <div className="metric-card">

          <small>New delivery requests</small>

          <h2>

            {

              orders.filter(

                o => o.status === 'ASSIGNED'

              ).length

            }

          </h2>

        </div>


        <div className="metric-card">

          <small>Reliability rating</small>

          <h2>★ {rider.reliability ?? '—'}</h2>

        </div>

      </div>


      {/* DELIVERY JOBS */}

      <section className="section">

        <h2>Your delivery jobs</h2>

        {orders.length

          ? (

            <div className="order-list">

              {cards}

            </div>

          )

          : placeholder(

              'No assigned deliveries',

              'Assign a rider from the owner dashboard.'

            )}

      </section>

    </main>

  );
}