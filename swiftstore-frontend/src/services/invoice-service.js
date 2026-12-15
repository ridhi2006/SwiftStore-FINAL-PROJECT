import {
  request
} from './commerce-service.js';

const path = shopId =>
  `/invoices/${encodeURIComponent(shopId)}`;

const inventory = shopId =>
  `/inventory/${encodeURIComponent(shopId)}`;

export const invoices = {

  upload(shopId, file) {

    const body = new FormData();

    body.append('invoice', file);

    return request(
      `${path(shopId)}/upload`,
      {
        method: 'POST',
        body
      }
    );
  },

  history: shopId =>
    request(
      `${path(shopId)}/history`
    ),

  get: (shopId, id) =>
    request(
      `${path(shopId)}/${encodeURIComponent(id)}`
    ),

  confirm: (shopId, id, body) =>
    request(
      `${path(shopId)}/${encodeURIComponent(id)}/confirm`,
      {
        method: 'POST',
        body
      }
    ),

  inventory: shopId =>
    request(
      inventory(shopId)
    ),

  publish: (shopId, id, body) =>
    request(
      `${inventory(shopId)}/drafts/${encodeURIComponent(id)}/publish`,
      {
        method: 'POST',
        body
      }
    )
};