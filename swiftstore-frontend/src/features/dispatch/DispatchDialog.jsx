import React from 'react';

import { api } from '../../services/api.js';

import { action } from '../../components/ui.jsx';

export async function dispatchModal(id) {

  const scores = await api.getDispatchScores(id);

  return (

    <>

      <div className="overlay">

        <section className="dispatch-dialog">

          <h2>⚡ Smart rider assignment</h2>

          <p>

            Rule-based scoring: distance from shop,
            current jobs, reliability and vehicle
            capacity.

          </p>

          <div className="dispatch-table">

            <div className="dispatch-table-heading">

              <span>Rider</span>

              <span>Distance</span>

              <span>Jobs</span>

              <span>Rating</span>

              <span>Score</span>

            </div>

            {scores.map(r => (

              <React.Fragment key={r.id}>

                <div className="dispatch-row">

                  <b>{r.name}</b>

                  <span>

                    {r.distance == null

                      ? 'Unknown'

                      : `${r.distance.toFixed(1)} km`}

                  </span>

                  <span>

                    {r.activeDeliveries}

                  </span>

                  <span>

                    {r.reliability}

                  </span>

                  <strong>

                    {r.eligible

                      ? r.score

                      : r.reason}

                  </strong>

                </div>

              </React.Fragment>

            ))}

          </div>

          {scores.some(r => r.eligible)

            ? action(

                'Assign highest-scoring eligible rider',

                'confirm-assign',

                {
                  'data-id': id
                }

              )

            : (

              <p>

                No eligible riders. Check availability,
                distance and capacity, then retry.

              </p>

            )

          }

          {action(

            'Cancel',

            'dismiss',

            '',

            'btn btn-outline'

          )}

        </section>

      </div>

    </>

  );
}