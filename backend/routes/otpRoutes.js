
const express = require("express");
const crypto = require("node:crypto");
const emailjs = require("@emailjs/nodejs");

const router = express.Router();

const otpStore = new Map();

const OTP_LIFETIME = 5 * 60 * 1000;
const RESEND_WAIT = 60 * 1000;
const MAX_ATTEMPTS = 5;

const normalizeEmail = email =>
  String(email || "").trim().toLowerCase();

function hashOtp(email, otp, salt) {
  return crypto
    .createHash("sha256")
    .update(`${email}:${otp}:${salt}`)
    .digest("hex");
}

router.post("/send", async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const name = String(req.body.name || "Customer")
    .trim()
    .slice(0, 80);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      message: "Enter a valid email."
    });
  }

  const existing = otpStore.get(email);

  if (existing && Date.now() < existing.resendAfter) {
    return res.status(429).json({
      message: "Please wait 60 seconds before requesting another OTP."
    });
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const salt = crypto.randomBytes(16).toString("hex");

  const record = {
    hash: hashOtp(email, otp, salt),
    salt,
    expiresAt: Date.now() + OTP_LIFETIME,
    resendAfter: Date.now() + RESEND_WAIT,
    attempts: 0
  };

  // Store the code before sending to prevent concurrent
  // requests from bypassing the resend cooldown.
  otpStore.set(email, record);

  try {
    await emailjs.send(
      process.env.EMAILJS_SERVICE_ID,
      process.env.EMAILJS_TEMPLATE_ID,
      {
        to_email: email,
        customer_name: name,
        otp_code: otp
      },
      {
        publicKey: process.env.EMAILJS_PUBLIC_KEY,
        privateKey: process.env.EMAILJS_PRIVATE_KEY
      }
    );

    return res.json({
      success: true,
      message: "Verification code sent to your email."
    });

  } catch (error) {
    otpStore.delete(email);

    console.error("OTP sending failed:", error);

    return res.status(502).json({
      message: "Email could not be sent. Check EmailJS settings."
    });
  }
});

router.post("/verify", (req, res) => {
  const email = normalizeEmail(req.body.email);
  const otp = String(req.body.otp || "").trim();

  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      message: "Enter the complete 6-digit code."
    });
  }

  const record = otpStore.get(email);

  if (!record) {
    return res.status(400).json({
      message: "Request a new verification code."
    });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);

    return res.status(400).json({
      message: "OTP expired. Request a new one."
    });
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    otpStore.delete(email);

    return res.status(429).json({
      message: "Too many incorrect attempts."
    });
  }

  record.attempts++;

  const receivedHash = Buffer.from(
    hashOtp(email, otp, record.salt),
    "hex"
  );

  const savedHash = Buffer.from(record.hash, "hex");

  const valid = crypto.timingSafeEqual(
    receivedHash,
    savedHash
  );

  if (!valid) {
    if (record.attempts >= MAX_ATTEMPTS) {
      otpStore.delete(email);
    }

    return res.status(400).json({
      message: "Incorrect OTP. Please try again."
    });
  }

  // Single-use OTP
  otpStore.delete(email);

  return res.json({
    success: true,
    message: "Email verification successful."
  });
});

module.exports = router;
