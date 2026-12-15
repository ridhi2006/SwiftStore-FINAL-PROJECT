import React from 'react';
import { api } from '../../services/api.js';
import { state } from '../../app/state.js';
import { img, action } from '../../components/ui.jsx';

export function locationModal() {
  const locations = api.locations.filter(l =>
    l.name.toLowerCase().includes(
      (state.locationSearch || '').toLowerCase()
    )
  );

  return (
    <div className="overlay location-overlay">
      <section
        className="location-dialog"
        role="dialog"
        aria-modal="true"
      >
        <div className="location-dialog-head">
          <span className="logo-mark">S</span>

          <b className="location-pill">
            15 KM DELIVERY RADIUS
          </b>

          {localStorage.getItem(
            'swiftstore_v2_location_confirmed'
          )
            ? action('×', 'close-location', '', 'dialog-close')
            : null}
        </div>

        <div className="location-dialog-grid">
          <div>
            <span className="overline">
              WELCOME TO SWIFTSTORE
            </span>

            <h2>Where should we deliver?</h2>

            <p>
              Select your area to find nearby local stores.
            </p>

            {action(
              '📍 Detect my current location',
              'gps',
              '',
              'btn btn-primary btn-wide'
            )}

            <p>Or choose a delivery area:</p>

            <input
              className="ss-filter"
              id="location-search"
              placeholder="Search your delivery area..."
              defaultValue={state.locationSearch || ''}
            />

            <div
              className="location-options"
              id="location-list"
            >
              {locations.length > 0 ? (
                locations.map(l => (
                  <button
                    key={l.id}
                    type="button"
                    data-act="select-location"
                    data-id={l.id}
                  >
                    📍

                    <span>
                      <b>{l.name}</b>
                      <small>Area centre</small>
                    </span>

                    →
                  </button>
                ))
              ) : (
                <p>No matching area.</p>
              )}
            </div>

            <p className="location-footnote">
              GPS needs browser permission.
              Select your actual delivery area to see
              registered shops within 15 km.
            </p>
          </div>

          <div className="location-visual">
            {img(
              'https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&w=850&q=85',
              'Fresh produce market',
              'location-visual-photo',
              '🥦'
            )}

            <div className="location-visual-card">
              🏪 &nbsp; The shop you choose, delivered.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}