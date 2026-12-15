export const API_BASE = (
  import.meta.env?.VITE_API_BASE_URL ||
  'http://localhost:5000'
).replace(/\/$/, '');

export async function request(
  path,
  options = {}
) {

  const {
    body,
    ...rest
  } = options;

  const isForm = body instanceof FormData;

  let response;

  try {

    response = await fetch(
      `${API_BASE}/api${path}`,
      {
        cache: 'no-store', credentials: 'include',

        ...rest,

        ...(body === undefined
          ? {}
          : {
              body: isForm
                ? body
                : JSON.stringify(body),

              headers: isForm
                ? {}
                : {
                    'Content-Type': 'application/json'
                  }
            })
      }
    );

  } catch {

    throw new Error(
      `Cannot reach SwiftStore backend at ${API_BASE}.`
    );
  }

  const data = await response.json()
    .catch(() => null);

  if (!response.ok || data === null) {

    throw new Error(
      data?.message ||
      `Request failed (${response.status}).`
    );
  }

  return data;
}

export const commerce = {

  state: () =>
    request('/commerce/state'),

  registerShop: body =>
    request('/commerce/shops', {
      method: 'POST',
      body
    }),

  order: body =>
    request('/commerce/orders', {
      method: 'POST',
      body
    }),

  transition: (id, action, actor) =>
    request(
      `/commerce/orders/${encodeURIComponent(id)}/transition`,
      {
        method: 'POST',
        body: { action, actor }
      }
    ),

  assign: (id, actor) =>
    request(
      `/commerce/orders/${encodeURIComponent(id)}/assign`,
      {
        method: 'POST',
        body: { actor }
      }
    ),

  updateRider: (id, body) =>
    request(
      `/commerce/riders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body
      }
    ),

  scores: id =>
    request(
      `/commerce/orders/${encodeURIComponent(id)}/scores`
    )
};