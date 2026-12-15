import React, {
  useEffect,
  useState
} from 'react';

import { api } from '../../services/api.js';

export default function RiderLocationControl({
  orders
}) {

  const active = orders.some(o =>

    [

      'RIDER_ACCEPTED',

      'ARRIVED_AT_PICKUP',

      'PICKED_UP',

      'OUT_FOR_DELIVERY'

    ].includes(o.status)

  );

  const [sharing, setSharing] =
    useState(false);

  const [message, setMessage] =
    useState('');


  // Stop sharing after delivery completion

  useEffect(() => {

    if (!active) {
      setSharing(false);
    }

  }, [active]);


  // Continuous GPS tracking

  useEffect(() => {

    if (!active || !sharing) return;

    if (!navigator.geolocation) {

      setMessage('GPS unavailable');

      setSharing(false);

      return;
    }

    let stopped = false;

    let sending = false;

    let lastSent = 0;

    let lastFix = 0;

    let requesting = false;

    const options = {

      enableHighAccuracy: true,

      maximumAge: 0,

      timeout: 15000
    };


    async function send(position) {

      if (

        stopped ||

        sending ||

        Date.now() - lastSent < 5000 ||

        !Number.isFinite(position.timestamp) ||

        Date.now() - position.timestamp > 15000 ||

        position.timestamp <= lastFix

      ) return;

      lastFix = position.timestamp;

      lastSent = Date.now();

      sending = true;

      try {

        await api.updateRider({

          lat: position.coords.latitude,

          lng: position.coords.longitude

        });

        if (!stopped) {

          setMessage(

            'GPS shared at ' +

            new Date().toLocaleTimeString()

          );
        }

      } catch (e) {

        if (!stopped) {
          setMessage(e.message);
        }

      } finally {

        sending = false;
      }
    }


    const failed = e => {

      if (!stopped) {

        setMessage(e.message);

        if (e.code === 1) {
          setSharing(false);
        }
      }
    };


    const watch = navigator.geolocation.watchPosition(

      send,

      failed,

      options

    );


    // Request fresh location even when stationary

    const timer = setInterval(() => {

      if (

        stopped ||

        requesting ||

        Date.now() - lastSent < 10000

      ) return;

      requesting = true;

      navigator.geolocation.getCurrentPosition(

        position => {

          requesting = false;

          send(position);
        },

        e => {

          requesting = false;

          failed(e);
        },

        options
      );

    }, 10000);


    return () => {

      stopped = true;

      clearInterval(timer);

      navigator.geolocation.clearWatch(watch);
    };

  }, [active, sharing]);


  return (

    <div className="gps-control">

      <button

        type="button"

        className="btn btn-primary"

        disabled={!active}

        onClick={() => setSharing(v => !v)}

      >

        {sharing

          ? 'Stop sharing location'

          : 'Start live location sharing'}

      </button>

      <p>

        {message ||

          'Share GPS only while delivering. Keep this page open.'}

      </p>

    </div>

  );
}