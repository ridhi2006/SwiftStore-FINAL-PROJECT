import L from 'leaflet';

export const valid = p =>

  Number.isFinite(p?.lat) &&

  Number.isFinite(p?.lng) &&

  Math.abs(p.lat) <= 90 &&

  Math.abs(p.lng) <= 180;


export const point = p => [
  p.lat,
  p.lng
];


export const fresh = rider =>

  valid(rider) &&

  Date.now() - Date.parse(
    rider.locationUpdatedAt
  ) >= 0 &&

  Date.now() - Date.parse(
    rider.locationUpdatedAt
  ) < 30000;


// Create custom map marker

export const pin = (emoji, type) =>

  L.divIcon({

    className: 'swift-map-icon',

    html: `
      <div class="map-pin ${type}">
        ${emoji}
      </div>
    `,

    iconSize: [44, 44],

    iconAnchor: [22, 22]
  });


// Map markers

export const shopIcon = pin(
  '🏪',
  'shop-pin'
);

export const homeIcon = pin(
  '🏠',
  'home-pin'
);

export const scooterIcon = pin(
  '🛵',
  'rider-pin'
);


// Map tile provider

export const tileUrl =

  import.meta.env.VITE_MAP_TILE_URL ||

  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';


export const tileAttribution =

  import.meta.env.VITE_MAP_ATTRIBUTION ||

  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';