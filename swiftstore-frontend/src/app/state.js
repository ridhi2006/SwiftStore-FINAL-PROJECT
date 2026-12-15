import { api } from '../services/api.js';
export const rupees = n =>
  '₹' + Number(n || 0).toLocaleString('en-IN');

export const label = {

  PLACED: 'Order placed',

  ACCEPTED: 'Shop accepted',

  PACKED: 'Ready for pickup',

  ASSIGNED: 'Rider assigned',

  RIDER_ACCEPTED: 'Rider accepted',

  ARRIVED_AT_PICKUP: 'Rider arrived at shop',

  PICKED_UP: 'Order picked up',

  OUT_FOR_DELIVERY: 'Out for delivery',

  DELIVERED: 'Delivered',

  REJECTED: 'Rejected'
};

export const ROLE = {
  customer:'Customer',
  owner:'Shop owner',
  rider:'Delivery partner'
};

export const target = user =>
  user?.role === 'owner' ? '/owner' :
  user?.role === 'rider' ? '/rider' : '/home';

export const path = () =>
  location.hash.substring(1) || '/home';

export const cartCount = () =>
  api.getCart().items.reduce((n,x) => n+x.qty,0);

export const state = {
  locationId:localStorage.getItem('swiftstore_v1_location') || 'chandigarh',
  geo:null,
  
showLocation:
  sessionStorage.getItem(
    'swiftstore_delivery_location_confirmed'
  ) !== 'yes',

  auth:null,
  role:'customer',
  cart:false,
  account:false,
  query:'',
  category:'All',
  shopCategory:'All',
  locationSearch:'',
  dispatch:null
};



export const coord = () =>
  state.geo ||
  api.locations.find(x => x.id === state.locationId) ||
  api.locations[0];

export const placeName = () =>
  state.geo ? 'Detected position' : coord().name;
