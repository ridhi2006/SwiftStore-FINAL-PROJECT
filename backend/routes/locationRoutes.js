
const express = require("express");

const router = express.Router();

const cache = new Map();
let lastRequestAt = 0;
let queue = Promise.resolve();

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

function validCoordinates(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function formatAddress(data) {
  const a = data.address || {};

  return {
    displayName: data.display_name || "",
    road: a.road || a.pedestrian || "",
    neighbourhood:
      a.neighbourhood ||
      a.suburb ||
      a.residential ||
      "",
    city:
      a.city ||
      a.town ||
      a.village ||
      a.municipality ||
      "",
    state: a.state || "",
    postcode: a.postcode || "",
    country: a.country || ""
  };
}

// Queue public requests to respect 1 request/second.
async function reverseGeocode(lat, lng) {
  const key =
    `${lat.toFixed(4)},${lng.toFixed(4)}`;

  if (cache.has(key)) {
    return cache.get(key);
  }

  const job = queue.then(async () => {
    // Recheck in case an earlier queued call
    // already populated the cache.
    if (cache.has(key)) return cache.get(key);

    const elapsed = Date.now() - lastRequestAt;

    if (elapsed < 1100) {
      await sleep(1100 - elapsed);
    }

    lastRequestAt = Date.now();

    const query = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: "jsonv2",
      addressdetails: "1",
      zoom: "18"
    });

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      10000
    );

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?${query}`,
        {
          signal: controller.signal,
          headers: {
            "User-Agent":
              `SwiftStoreStudentProject/1.0 (${process.env.CONTACT_EMAIL})`,
            "Accept-Language": "en",
            "Accept": "application/json"
          }
        }
      );

      if (!response.ok) {
        throw new Error(
          `Geocoder returned ${response.status}`
        );
      }

      const data = await response.json();
      const result = formatAddress(data);

      // Cache for 24 hours in this server process
      cache.set(key, result);

      setTimeout(
        () => cache.delete(key),
        24 * 60 * 60 * 1000
      ).unref();

      return result;

    } finally {
      clearTimeout(timeout);
    }
  });

  queue = job.catch(() => {});
  return job;
}

router.post("/reverse", async (req, res) => {
  const lat = Number(req.body.latitude);
  const lng = Number(req.body.longitude);

  if (!validCoordinates(lat, lng)) {
    return res.status(400).json({
      success: false,
      message: "Invalid coordinates"
    });
  }

  if (
    !process.env.CONTACT_EMAIL ||
    process.env.CONTACT_EMAIL ===
      "your-project-contact@example.com"
  ) {
    return res.status(503).json({
      success: false,
      message: "Configure CONTACT_EMAIL first"
    });
  }

  try {
    const address = await reverseGeocode(lat, lng);

    return res.json({
      success: true,
      coordinates: {
        latitude: lat,
        longitude: lng
      },
      address,
      attribution:
        "© OpenStreetMap contributors"
    });

  } catch (error) {
    console.error("Geocoding failed:", error.message);

    return res.status(502).json({
      success: false,
      message:
        "Address lookup is temporarily unavailable. " +
        "Please enter your address manually."
    });
  }
});

module.exports = router;
