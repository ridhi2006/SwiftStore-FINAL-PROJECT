import React from 'react';

import { api } from '../services/api.js';

import { state } from '../app/state.js';

import {
  img,
  action,
  placeholder
} from '../components/ui.jsx';

import {
  ProductCard
} from '../components/ProductCard.jsx';

export async function shopPage(id) {

  const [shop, products] = await Promise.all([

    api.getShop(id),

    api.getProducts(id)

  ]);

  if (!shop) {

    return placeholder(

      'Shop not found',

      'Please choose another store.'

    );
  }

  const cart = api.getCart();

  const quantities = id === cart.shopId

    ? Object.fromEntries(
        cart.items.map(x => [
          x.productId,
          x.qty
        ])
      )

    : {};

  return (

    <ShopPage
      shop={shop}
      products={products}
      quantities={quantities}
    />

  );
}

export function ShopPage({
  shop,
  products,
  quantities
}) {

  return (

    <main className="container section">

      <div className="breadcrumbs">

        <a href="#/home">Home</a>

        {' › '}

        {shop.name}

      </div>

      <div className="shop-banner">

        <div className="shop-banner-left">

          <span className="eyebrow">

            REGISTERED LOCAL SHOP

          </span>

          <h1>{shop.name}</h1>

          <p>📍 {shop.neighborhood}</p>

          <p>

            {shop.rating == null

              ? 'New shop'

              : `★ ${shop.rating}`}

            {' • '}

            {shop.eta}

          </p>

          <p>{shop.description}</p>

        </div>

        <div className="shop-banner-photo">

          {img(
            shop.image,
            shop.name,
            'banner-photo',
            shop.banner
          )}

        </div>

      </div>

      <div className="section-top">

        <div>

          <span className="overline">

            SHOP THIS STORE ONLY

          </span>

          <h2>Fresh products, local prices.</h2>

        </div>

      </div>

      <div className="filter-row">

        <div className="category-scroll">

          {[
            'All',

            ...new Set(
              products.map(p => p.category)
            )

          ].map(c => action(

            c,

            'shop-category',

            { 'data-category': c },

            'category-pill ' +

            (state.shopCategory === c
              ? 'selected'
              : '')

          ))}

        </div>

        <input

          className="ss-filter"

          id="product-search"

          placeholder={
            'Search within ' + shop.name
          }

          defaultValue={state.query}

        />

      </div>

      <div
        className="product-grid"
        id="products"
      >

        {!products.length && (

          <p>No products published yet.</p>

        )}

        {products.map(p => (

          <ProductCard

            key={p.id}

            p={p}

            qty={quantities[p.id] || 0}

          />

        ))}

      </div>

    </main>
  );
}