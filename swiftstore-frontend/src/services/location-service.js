
const API_BASE = (import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000");

const STORAGE_KEY = "swiftstore_delivery_address";

export const locationService = {
  detectCoordinates() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error(
          "Your browser does not support location detection."
        ));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        position => resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        }),

        error => {
          const messages = {
            1: "Location permission denied. Enter address manually.",
            2: "Your location is unavailable. Try again.",
            3: "Location detection timed out."
          };

          reject(new Error(
            messages[error.code] || "Unable to detect location."
          ));
        },

        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 60000
        }
      );
    });
  },

  async reverseGeocode(coords) {
    const response = await fetch(
      `${API_BASE}/api/location/reverse`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(coords)
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Unable to resolve address."
      );
    }

    return result;
  },

  async detect() {
    const coords = await this.detectCoordinates();
    const result = await this.reverseGeocode(coords);

    return {
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      ...result.address
    };
  },

  save(address) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(address)
    );
  },

  getSaved() {
    try {
      return JSON.parse(
        localStorage.getItem(STORAGE_KEY)
      );
    } catch {
      return null;
    }
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  }
};
