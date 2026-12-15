
const PAYMENT_API = (import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000") + "/api/payments";

async function post(path, data) {
  const response = await fetch(`${PAYMENT_API}/${path}`, {
    method: "POST", credentials: "include",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Payment request failed."
    );
  }

  return result;
}

export async function payWithRazorpay({
  amount,
  name,
  email,
  phone
}) {
  if (!window.Razorpay) {
    throw new Error(
      "Razorpay Checkout is not loaded. Check index.html."
    );
  }

  // A Razorpay order must be created on the backend.
  const created = await post("create-order", { amount });

  return new Promise((resolve, reject) => {
    let settled = false;

    const finish = (error, result) => {
      if (settled) return;
      settled = true;

      if (error) reject(error);
      else resolve(result);
    };

    const checkout = new window.Razorpay({
      key: created.keyId,
      amount: created.amount,
      currency: created.currency,
      name: "SwiftStore",
      description: "Hyperlocal grocery delivery",
      order_id: created.razorpayOrderId,

      prefill: {
        name,
        email,
        contact: phone
      },

      theme: {
        color: "#2ECC71"
      },

      modal: {
        ondismiss: () => {
          finish(new Error("Payment cancelled."));
        }
      },

      handler: async response => {
        try {
          const verified = await post("verify", {
            razorpay_order_id:
              response.razorpay_order_id,
            razorpay_payment_id:
              response.razorpay_payment_id,
            razorpay_signature:
              response.razorpay_signature
          });

          finish(null, verified);

        } catch (error) {
          finish(error);
        }
      }
    });

    checkout.on("payment.failed", response => {
      finish(new Error(
        response.error?.description ||
          "Payment failed. Please retry."
      ));
    });

    checkout.open();
  });
}
