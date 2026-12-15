import React, {
  useState,
  useRef,
  useEffect
} from 'react';

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
  useMap
} from 'react-leaflet';

import {
  locationService
} from '../../services/location-service.js';

import {
  valid,
  point,
  homeIcon,
  shopIcon,
  tileUrl,
  tileAttribution
} from './mapUtils.js';

import {
  kmBetween
} from '../../services/api.js';

import 'leaflet/dist/leaflet.css';

import './tracking.css';


// Select location by clicking map

function ClickPin({ onPick }) {

  useMapEvents({

    click: e => onPick({

      lat: e.latlng.lat,

      lng: e.latlng.lng

    })
  });

  return null;
}


// Recenter map on GPS location

function Center({ position }) {

  const map = useMap();

  useEffect(() => {

    if (position) {
      map.setView(point(position), 15);
    }

  }, [map, position]);

  return null;
}


// Main delivery pin component

export default function DeliveryPinPicker({
  shop,
  savedAddress
}) {

  const saved = {

    lat: savedAddress?.latitude,

    lng: savedAddress?.longitude
  };

  const [selected, setSelected] = useState(
    () => valid(saved) ? saved : null
  );

  const [confirmed, setConfirmed] =
    useState(false);

  const [center, setCenter] =
    useState(null);

  const [message, setMessage] =
    useState('');

  const [busy, setBusy] =
    useState(false);

  const version = useRef(0);

  useEffect(() => () => {
    version.current++;
  }, []);

  const inRange =

    valid(shop) &&

    valid(selected) &&

    kmBetween(shop, selected) <= 15;


  function pick(position) {

    version.current++;

    setBusy(false);

    setSelected(position);

    setConfirmed(false);

    setMessage('');
  }


  // Detect actual GPS location

  async function locate() {

    const stamp = ++version.current;

    setBusy(true);

    setMessage('');

    try {

      const position =
        await locationService.detectCoordinates();

      if (stamp !== version.current) return;

      const next = {

        lat: position.latitude,

        lng: position.longitude
      };

      if (!valid(next)) {
        throw Error('Invalid GPS position');
      }

      pick(next);

      setCenter(next);

    } catch (e) {

      if (stamp === version.current) {
        setMessage(e.message);
      }

    } finally {

      if (stamp === version.current) {
        setBusy(false);
      }
    }
  }

  if (!valid(shop)) {

    return (
      <p>
        Shop coordinates unavailable.
        Contact the shop before ordering.
      </p>
    );
  }

  return (

    <section className="delivery-pin-picker">

      <h3>Confirm your delivery location</h3>

      <p>
        Tap the map at your exact delivery address
        or use GPS. Make sure the address matches
        the selected pin.
      </p>

      <MapContainer

        center={point(selected || shop)}

        zoom={14}

        className="checkout-pin-map"

        scrollWheelZoom={false}

      >

        <TileLayer

          url={tileUrl}

          attribution={tileAttribution}

        />

        {/* SHOP LOCATION */}

        <Marker

          position={point(shop)}

          icon={shopIcon}

        >

          <Popup>{shop.name}</Popup>

        </Marker>


        {/* CUSTOMER LOCATION */}

        {valid(selected) && (

          <Marker

            position={point(selected)}

            icon={homeIcon}

            draggable

            eventHandlers={{

              dragend: e => {

                const p = e.target.getLatLng();

                pick({

                  lat: p.lat,

                  lng: p.lng

                });
              }
            }}

          >

            <Popup>Delivery pin</Popup>

          </Marker>

        )}

        <ClickPin onPick={pick} />

        <Center position={center} />

      </MapContainer>


      {/* MAP ACTIONS */}

      <div className="order-actions">

        <button

          type="button"

          className="btn btn-outline"

          disabled={busy}

          onClick={locate}

        >

          {busy
            ? 'Locating…'
            : '📍 Use my current GPS'}

        </button>

        <button

          type="button"

          className="btn btn-primary"

          disabled={!inRange}

          onClick={() => setConfirmed(true)}

        >

          {confirmed
            ? '✓ Pin confirmed'
            : 'Confirm delivery pin'}

        </button>

      </div>

      {selected && (

        <p>

          {selected.lat.toFixed(5)},

          {' '}

          {selected.lng.toFixed(5)}

          {' · '}

          {inRange

            ? 'Within service area'

            : 'Outside 15 km service area'}

        </p>

      )}

      {message && (
        <p role="alert">{message}</p>
      )}


      {/* Hidden checkout form fields */}

      <input

        type="hidden"

        name="dropLat"

        value={
          confirmed && inRange
            ? selected.lat
            : ''
        }

      />

      <input

        type="hidden"

        name="dropLng"

        value={
          confirmed && inRange
            ? selected.lng
            : ''
        }

      />

      <small>

        {confirmed && inRange

          ? 'Pin saved for this checkout.'

          : 'Confirm the pin before payment.'}

        {' '}Map tiles use the configured map provider.

      </small>

    </section>

  );
}