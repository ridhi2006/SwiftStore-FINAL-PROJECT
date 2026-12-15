import React, {
  useState,
  useEffect,
  useRef
} from 'react';

import {

  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap

} from 'react-leaflet';

import { api } from '../../services/api.js';

import {
  request
} from '../../services/commerce-service.js';

import {

  valid,
  point,
  fresh,
  shopIcon,
  homeIcon,
  scooterIcon,
  tileUrl,
  tileAttribution

} from './mapUtils.js';

import 'leaflet/dist/leaflet.css';

import './tracking.css';

const pickup = [

  'RIDER_ACCEPTED',
  'ARRIVED_AT_PICKUP'

];

const delivery = [

  'PICKED_UP',
  'OUT_FOR_DELIVERY'

];


// Smooth scooter movement animation

function MovingRider({ rider }) {

  const [pos, setPos] = useState(
    () => point(rider)
  );

  const previous = useRef(pos);

  useEffect(() => {

    const from = previous.current;

    const to = point(rider);

    const start = performance.now();

    let frame;

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    function animate(now) {

      const t = reduced

        ? 1

        : Math.min(1, (now - start) / 850);

      const next = from.map(
        (v, i) => v + (to[i] - v) * t
      );

      previous.current = next;

      setPos(next);

      if (t < 1) {

        frame = requestAnimationFrame(animate);
      }
    }

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);

  }, [rider.lat, rider.lng]);

  return (

    <Marker

      icon={scooterIcon}

      position={pos}

    >

      <Popup>

        Latest reported rider position

      </Popup>

    </Marker>

  );
}


// Fit map to relevant locations

function FitControl({ points, fitKey }) {

  const map = useMap();

  const ref = useRef(points);

  ref.current = points;

  useEffect(() => {

    const p = ref.current;

    if (p.length > 1) {

      map.fitBounds(p, {

        padding: [45, 45],

        maxZoom: 16

      });

    } else if (p.length) {

      map.setView(p[0], 14);
    }

  }, [map, fitKey]);

  return null;
}


// Main map component

export default function LiveDeliveryMap({

  shop,

  rider,

  order

}) {

  const leg = pickup.includes(order.status)

    ? 'pickup'

    : delivery.includes(order.status)

      ? 'delivery'

      : null;

  const hasRider =

    !!leg &&

    valid(rider) &&

    !!rider.locationUpdatedAt;

  const isFresh =
    hasRider && fresh(rider);

  const drop = order.dropLocation;

  const destination =
    leg === 'pickup' ? shop : drop;

  const [route, setRoute] =
    useState(null);

  const [fit, setFit] =
    useState(0);

  const [routeError, setRouteError] =
    useState('');

  const canRoute =

    isFresh &&

    valid(destination);

  const routeKey =

    `${order.id}:${leg}:${rider?.id}:` +

    `${destination?.lat}:${destination?.lng}`;


  // Refresh road route every 30 seconds

  useEffect(() => {

    setRoute(null);

    setRouteError('');

    if (!canRoute) return;

    let stopped = false;

    let controller;

    let busy = false;

    async function load() {

      if (busy) return;

      busy = true;

      controller = new AbortController();

      try {

        const result = await request(

          `/commerce/orders/${encodeURIComponent(order.id)}/route`,

          {

            method: 'POST',

            body: {
              actor: api.session()
            },

            signal: controller.signal
          }
        );

        if (!stopped) {

          setRoute(

            result.available

              ? {
                  ...result,
                  key: routeKey
                }

              : null
          );

          setRouteError(

            result.available

              ? ''

              : result.reason
          );
        }

      } catch (e) {

        if (!stopped) {

          setRoute(null);

          setRouteError(e.message);
        }

      } finally {

        busy = false;
      }
    }

    load();

    const timer = setInterval(load, 30000);

    return () => {

      stopped = true;

      clearInterval(timer);

      controller?.abort();
    };

  }, [routeKey, canRoute]);


  if (!valid(shop)) {
    return <p>Shop map location unavailable.</p>;
  }

  const shown =

    canRoute &&

    route?.key === routeKey &&

    Date.now() - Date.parse(route.calculatedAt) < 65000

      ? route

      : null;

  const points = [

    shop,

    drop,

    hasRider ? rider : null

  ].filter(valid).map(point);

  const isRider =
    api.session()?.role === 'rider';

  const directions = valid(destination)

    ? 'https://www.google.com/maps/dir/?api=1' +

      `&destination=${encodeURIComponent(
        destination.lat + ',' + destination.lng
      )}` +

      '&travelmode=driving'

    : null;


  return (

    <section className="live-delivery-map">

      {/* ETA HERO SECTION */}

      <header className="tracking-hero">

        <div>

          <small>

            {leg === 'pickup'

              ? 'PICKUP JOURNEY'

              : leg === 'delivery'

                ? 'DELIVERY JOURNEY'

                : 'ORDER TRACKING'}

          </small>

          <h2>

            {shown

              ? `~${Math.max(
                  1,
                  Math.ceil(shown.durationSeconds / 60)
                )} min to ${
                  leg === 'pickup'
                    ? 'shop'
                    : 'destination'
                }`

              : order.status === 'DELIVERED'

                ? 'Delivered successfully'

                : leg

                  ? 'Waiting for route estimate'

                  : 'Preparing your order'}

          </h2>

          <p>

            {shown

              ? `${(
                  shown.distanceMeters / 1000
                ).toFixed(1)} km remaining · Road estimate, no live traffic`

              : order.status === 'DELIVERED'

                ? 'Your order has been completed.'

                : routeError ||

                  'ETA appears when fresh GPS and a destination are available.'}

          </p>

        </div>

        <span

          className="tracking-scooter"

          aria-hidden="true"

        >

          {order.status === 'DELIVERED'
            ? '✓'
            : '🛵'}

        </span>

      </header>


      {/* LIVE LOCATION INDICATOR */}

      <div className="map-status">

        <span

          className={
            isFresh ? 'live-dot' : 'offline-dot'
          }

        />

        {isFresh

          ? 'Live rider GPS'

          : hasRider

            ? 'Last known rider position'

            : order.status === 'DELIVERED'

              ? 'Delivery complete'

              : 'Waiting for rider GPS'}

        <button

          type="button"

          className="btn btn-outline btn-small"

          onClick={() => setFit(n => n + 1)}

        >

          Recenter

        </button>

      </div>


      {/* LIVE MAP */}

      <MapContainer

        center={point(shop)}

        zoom={14}

        className="delivery-map"

        scrollWheelZoom={false}

      >

        <TileLayer

          url={tileUrl}

          attribution={tileAttribution}

        />


        {/* SHOP MARKER */}

        <Marker

          position={point(shop)}

          icon={shopIcon}

        >

          <Popup>{shop.name}</Popup>

        </Marker>


        {/* CUSTOMER HOME MARKER */}

        {valid(drop) && (

          <Marker

            position={point(drop)}

            icon={homeIcon}

          >

            <Popup>Delivery destination</Popup>

          </Marker>

        )}


        {/* MOVING SCOOTER */}

        {hasRider && (

          <MovingRider

            key={rider.id}

            rider={rider}

          />

        )}


        {/* ACTUAL ROAD ROUTE */}

        {shown && (

          <Polyline

            positions={shown.points}

            pathOptions={{

              color: '#198e4c',

              weight: 6,

              opacity: 0.9

            }}

          />

        )}

        <FitControl

          points={points}

          fitKey={`${routeKey}:${fit}:${hasRider}`}

        />

      </MapContainer>


      {/* NAVIGATION DETAILS */}

      <div className="tracking-map-footer">

        {!valid(drop) && (

          <p>

            No delivery pin for this order.
            New orders include a checkout pin.

          </p>

        )}

        {hasRider && (

          <small>

            GPS: {
              new Date(
                rider.locationUpdatedAt
              ).toLocaleTimeString()
            }

          </small>

        )}

        {shown && (

          <small>

            {' · Route: '}

            {
              new Date(
                shown.calculatedAt
              ).toLocaleTimeString()
            }

          </small>

        )}

        {isRider && leg && directions && (

          <a

            className="btn btn-primary"

            href={directions}

            target="_blank"

            rel="noopener noreferrer"

          >

            Open directions to {
              leg === 'pickup'
                ? 'shop'
                : 'customer'
            } ↗

          </a>

        )}

      </div>

    </section>

  );
}