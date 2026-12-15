import React from 'react';
import { api } from '../services/api.js';
import { ROLE } from '../app/state.js';
import { action } from '../components/ui.jsx';

export function accountPage() {
  const u = api.session();

  return (<>
    <main className="container section">
      <div className="page-header"><h1>Account details</h1></div>

      {u ? (<>
        <div className="panel profile-card">
          <div className="profile-avatar">{u.name[0]}</div>
          <div>
            <h2>{u.name}</h2>
            <p>{u.email}</p>
            <p>{ROLE[u.role]} • Demo account</p>
          </div>
          {action('Log out','logout','','btn btn-outline')}
        </div>
       </>) : action('Login / Signup','auth')}
    </main>
   </>);
}
