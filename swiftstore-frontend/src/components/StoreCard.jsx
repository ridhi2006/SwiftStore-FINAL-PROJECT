import React from 'react';

import {
  img
} from '../components/ui.jsx';

export function StoreCard({
  s,
  searchText = ''
}) {

  return (

    <article

      className="store-card ss-shop-card"

      data-search={searchText.toLowerCase()}

    >

      <a

        className="store-visual"

        href={'#/shop/' + s.id}

      >

        {img(
          s.image,
          s.name,
          'shop-photo',
          s.banner
        )}

        <span className="verified-tag">

          Registered local store

        </span>

      </a>

      <div className="store-card-content">

        <div className="store-brow">

          <span>{s.category}</span>

          <b>

            {s.rating == null

              ? 'New shop'

              : `★ ${s.rating}`}

          </b>

        </div>

        <h3>

          <a href={'#/shop/' + s.id}>

            {s.name}

          </a>

        </h3>

        <p className="store-address">

          📍 {s.neighborhood}

        </p>

        <div className="store-bottom">

          <b>🛵 {s.eta}</b>

          <span>

            {s.distance.toFixed(1)} km

          </span>

        </div>

        <a

          className="text-link"

          href={'#/shop/' + s.id}

        >

          Shop now →

        </a>

      </div>

    </article>

  );
}