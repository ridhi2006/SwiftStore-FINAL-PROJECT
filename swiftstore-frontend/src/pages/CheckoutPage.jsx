import React from 'react';

import DeliveryPinPicker from
  '../features/tracking/DeliveryPinPicker.jsx';

import { api } from '../services/api.js';

import { rupees } from '../app/state.js';

import {

  placeholder,

  priceInfo

} from '../components/ui.jsx';

import {

  locationService

} from '../services/location-service.js';


export async function checkout() {

  const c = await api.getCartDetails();

  if (!c.items.length || !c.shop) {

    return (

      <main className="container section">

        {placeholder(

          'Nothing in your cart',

          'Start shopping first.'

        )}

      </main>

    );
  }

  const user = api.session();

  const savedAddress =
    locationService.getSaved();

  const fullAddress = savedAddress

    ? [

        savedAddress.house,

        savedAddress.address

      ].filter(Boolean).join(', ')

    : '';

  return (

    <CheckoutPage

      c={c}

      user={user}

      savedAddress={savedAddress}

      fullAddress={fullAddress}

    />

  );
}


export function CheckoutPage({

  c,

  user,

  savedAddress,

  fullAddress

}) {

  return (

    <main className="container section">

      <div className="page-header">

        <span className="overline">

          DEMO CHECKOUT

        </span>

        <h1>Checkout • Choose Payment</h1>

        <p>
          Ordering from <b>{c.shop.name}</b>
        </p>

      </div>

      <div className="checkout-layout">

        <form

          id="checkout-form"

          className="panel checkout-card"

        >

          <h2>Delivery details</h2>


          <label>

            Full name

            <input

              required

              name="name"

              defaultValue={user?.name || ''}

              placeholder="Enter name"

            />

          </label>


          <label>

            Phone number

            <input

              required

              name="phone"

              type="tel"

              placeholder="9876543210"

            />

          </label>


          <label>

            Full delivery address

            <textarea

              required

              name="address"

              placeholder="Enter your complete delivery address"

              defaultValue={fullAddress}

            />

          </label>


          <label>

            Landmark (optional)

            <input

              name="landmark"

              defaultValue={savedAddress?.landmark || ''}

              placeholder="Near park / school"

            />

          </label>


          {/* DELIVERY LOCATION MAP */}

          <DeliveryPinPicker

            key={c.shop.id}

            shop={c.shop}

            savedAddress={savedAddress}

          />


          {/* PAYMENT OPTIONS */}

          <div className="swift-payment-box">

            <h3>Choose payment method</h3>

            <p>

              Choose online payment or pay upon delivery.

            </p>

            <label className="swift-payment-option">

              <input

                type="radio"

                name="paymentMethod"

                defaultValue="online"

                defaultChecked

              />

              <span>

                <strong>💳 Pay Online</strong>

                <small>

                  UPI / Google Pay / Cards / Netbanking

                </small>

              </span>

              <b>Razorpay</b>

            </label>


            <label className="swift-payment-option">

              <input

                type="radio"

                name="paymentMethod"

                defaultValue="cod"

              />

              <span>

                <strong>💵 Cash on Delivery</strong>

                <small>

                  Pay when your order arrives

                </small>

              </span>

            </label>

          </div>


          <button

            type="submit"

            className="btn btn-primary btn-wide"

            id="swift-place-order"

          >

            Continue to payment / Place order →

          </button>

        </form>


        {/* ORDER SUMMARY */}

        <div className="panel checkout-summary">

          <h2>Order summary</h2>

          {c.items.map(p => (

            <p key={p.id}>

              {p.name} × {p.qty} — {

                rupees(p.price * p.qty)

              }

            </p>

          ))}

          {priceInfo(c.subtotal)}

        </div>

      </div>

    </main>

  );
}