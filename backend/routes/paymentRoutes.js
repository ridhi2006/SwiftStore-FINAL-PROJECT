
const express = require("express");
const Razorpay = require("razorpay");
const crypto = require("node:crypto");

const router = express.Router();

const gateway = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// Test-only records. Use a database for production.
const paymentOrders = new Map();

// Creates a Razorpay order
router.post("/create-order", async (req, res) => {
  try {
    if (!gateway || process.env.RAZORPAY_MODE !== "test") {
      return res.status(503).json({
        message: "Only test payments are enabled."
      });
    }

    const amount = Number(req.body.amount);

    if (
      !Number.isSafeInteger(amount) ||
      amount < 1 ||
      amount > 100000
    ) {
      return res.status(400).json({
        message: "Invalid order amount."
      });
    }

    // DEMO ONLY: amount is supplied by frontend.
    // Production: calculate amount from server-side
    // product catalogue, cart and delivery fees.
    const razorpayOrder = await gateway.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `ss_${crypto.randomUUID().slice(0, 20)}`
    });

    paymentOrders.set(razorpayOrder.id, {
      userId: req.user.id,
      amountPaise: razorpayOrder.amount,
      verified: false,
      paymentId: null
    });

    res.json({
      success: true,
      keyId: process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency
    });

  } catch (error) {
    console.error("Create payment:", error);

    res.status(500).json({
      message: "Unable to create Razorpay order."
    });
  }
});

// Verify Checkout response on the backend
router.post("/verify", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    const record = paymentOrders.get(razorpay_order_id);

    if (
      !record || record.userId !== req.user.id ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        message: "Invalid payment verification request."
      });
    }

    const expected = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const isAuthentic = crypto.timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(razorpay_signature, "hex")
    );

    if (!isAuthentic) {
      return res.status(400).json({
        message: "Invalid payment signature."
      });
    }

    // Signature is necessary, but a captured
    // payment status check is also required.
    const payment = await gateway.payments.fetch(
      razorpay_payment_id
    );

    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      payment.currency !== "INR" ||
      payment.amount !== record.amountPaise
    ) {
      return res.status(409).json({
        message:
          "Payment has not been captured yet. " +
          "Do not place another order."
      });
    }

    // Accept the same verified payment only once.
    if (record.verified) {
      return res.status(409).json({
        message: "Payment has already been verified."
      });
    }

    record.verified = true;
    record.paymentId = razorpay_payment_id;

    res.json({
      success: true,
      paymentId: razorpay_payment_id,
      razorpayOrderId: razorpay_order_id,
      status: "captured"
    });

  } catch (error) {
    console.error("Verify payment:", error);

    res.status(500).json({
      message: "Unable to verify payment."
    });
  }
});

module.exports = router;
