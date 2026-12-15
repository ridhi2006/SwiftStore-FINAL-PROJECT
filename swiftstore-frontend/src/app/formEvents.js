import {
  api,
  kmBetween
} from '../services/api.js';

import {
  payWithRazorpay
} from '../services/payment-service.js';

import {
  state,

  path
} from './state.js';


export function registerFormEvents({

  render,

  go,

  notify,

  filterVisible

}) {

  document.addEventListener('submit', async e => {

    const form = e.target;

    if (![



      'checkout-form',

      'global-search-form'

    ].includes(form.id)) {

      return;
    }

    e.preventDefault();


    // ========================================
    // GLOBAL SEARCH
    // ========================================

    if (form.id === 'global-search-form') {

      if (

        path() !== '/home' &&

        !path().startsWith('/shop/')

      ) {

        go('/home');

      } else {

        filterVisible();
      }

      return;
    }


    // ========================================
    // LOGIN / SIGNUP + EMAIL OTP
    // ========================================

    if (form.id === 'checkout-form') {

      const button = form.querySelector(
        'button[type="submit"]'
      );

      if (button.disabled) return;

      const values = Object.fromEntries(

        new FormData(form)

      );

      const user = api.session();

      if (!user || user.role !== 'customer') {

        notify(

          'Please sign in as a customer.',

          true

        );

        return;
      }

      button.disabled = true;

      button.textContent = 'Processing...';

      try {

        // Get cart

        const cart = await api.getCartDetails();

        if (!cart.items.length) {

          throw new Error(

            'Your cart is empty.'

          );
        }


        // NEW: Validate delivery coordinates

        if (

          !values.dropLat?.trim() ||

          !values.dropLng?.trim()

        ) {

          throw new Error(

            'Confirm your delivery pin on the map.'

          );
        }

        const dropLocation = {

          lat: Number(values.dropLat),

          lng: Number(values.dropLng)

        };


        // Check 15 km delivery radius

        if (

          !Number.isFinite(dropLocation.lat) ||

          !Number.isFinite(dropLocation.lng) ||

          Math.abs(dropLocation.lat) > 90 ||

          Math.abs(dropLocation.lng) > 180 ||

          !Number.isFinite(cart.shop?.lat) ||

          !Number.isFinite(cart.shop?.lng) ||

          kmBetween(cart.shop, dropLocation) > 15

        ) {

          throw new Error(

            'Choose a valid delivery pin within 15 km of the shop.'

          );
        }


        // Calculate order total

        const subtotal = cart.subtotal;

        const deliveryFee =

          subtotal >= 499 ? 0 : 29;

        const total = subtotal + deliveryFee;


        // Selected payment method

        const method = values.paymentMethod;

        if (!['online', 'cod'].includes(method)) {

          throw new Error(

            'Please choose a payment method.'

          );
        }

        let payment = null;


        // RAZORPAY ONLINE PAYMENT

        if (method === 'online') {

          payment = await payWithRazorpay({

            amount: total,

            name: values.name,

            email: user.email,

            phone: values.phone

          });

          if (payment?.status !== 'captured') {

            throw new Error(

              'Payment has not been confirmed.'

            );
          }
        }


        // CREATE ORDER WITH DELIVERY LOCATION

        // This retains the existing demo checkout.
        // Production requires backend payment/order binding.

        const order = await api.createOrder({

          name: values.name,

          phone: values.phone,

          address: values.address,

          dropLocation,

          landmark: values.landmark || '',

          paymentMethod: method,

          paymentStatus:

            method === 'online'

              ? 'PAID'

              : 'COD_PENDING',

          razorpayPaymentId:

            payment?.paymentId || null,

          razorpayOrderId:

            payment?.razorpayOrderId || null

        });


        // Order success

        if (method === 'online') {

          notify(

            'Payment verified! Order placed successfully.'

          );

        } else {

          notify(

            'Cash on Delivery order placed!'

          );
        }


        // Redirect to live tracking page

        go('/track/' + order.id);

      } catch (error) {

        console.error(

          'SwiftStore checkout error:',

          error

        );

        notify(

          error.message || 'Checkout failed.',

          true

        );

      } finally {

        if (button.isConnected) {

          button.disabled = false;

          button.textContent =

            'Continue to payment / Place order →';
        }
      }

      return;
    }

  });
}