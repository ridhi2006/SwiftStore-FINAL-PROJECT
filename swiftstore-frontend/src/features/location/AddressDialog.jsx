import React from 'react';
import { state } from '../../app/state.js';
import { locationService } from '../../services/location-service.js';
import { mountDialog, clearOverlay } from '../../app/reactRoots.jsx';
export function showAddressConfirmation(location, { render, go, notify }) {
  clearOverlay();

  const modal = document.createElement("div");
  modal.className = "ss-address-overlay";

  document.body.append(modal);
  const removeDialog = mountDialog(modal, (<>
    <section className="ss-address-dialog" role="dialog" aria-modal="true" aria-label="Confirm delivery address">

      <button type="button" className="ss-address-close" id="address-cancel">✕</button>

      <span className="ss-address-icon">📍</span>

      <h2>Confirm your delivery address</h2>

      <p>
        We found your approximate location.
        Please confirm the exact delivery address.
      </p>

      <form id="confirm-address-form">

        <label>
          Detected address
          <textarea name="address" required={true}></textarea>
        </label>

        <label>
          House / flat / floor
          <input name="house" placeholder="House 21, Floor 2" />
        </label>

        <label>
          Landmark
          <input name="landmark" placeholder="Near the main market" />
        </label>

        <small id="location-accuracy"></small>

        <button className="ss-address-save" type="submit">
          ✓ Confirm delivery location
        </button>

      </form>
    </section>
   </>));

  const close = () => {
    removeDialog();
    state.pendingAddress = null;
    state.showLocation = true;
    render();
  };

  modal.querySelector("#address-cancel")
    .addEventListener("click", close);

  modal.querySelector('[name="address"]').value =
    location.displayName ||
    [
      location.road,
      location.neighbourhood,
      location.city,
      location.state,
      location.postcode
    ].filter(Boolean).join(", ");

  modal.querySelector("#location-accuracy").textContent =
    location.accuracy
      ? `Estimated location accuracy: ±${Math.round(
          location.accuracy
        )} metres`
      : "";

  modal.querySelector("#confirm-address-form")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const values = Object.fromEntries(
        new FormData(event.target)
      );

      const confirmed = {
        ...location,
        address: values.address.trim(),
        house: values.house.trim(),
        landmark: values.landmark.trim()
      };

      locationService.save(confirmed);

      state.geo = {
        lat: confirmed.latitude,
        lng: confirmed.longitude
      };

      state.showLocation = false;
      state.pendingAddress = null;

      sessionStorage.setItem(
        "swiftstore_delivery_location_confirmed",
        "yes"
      );

      removeDialog();

      notify("Delivery address confirmed!");

      go("/home");
    });

  // Keep the underlying old location modal hidden
  // while this confirmation dialog is open.
  // The confirmation uses its own React root.
}
