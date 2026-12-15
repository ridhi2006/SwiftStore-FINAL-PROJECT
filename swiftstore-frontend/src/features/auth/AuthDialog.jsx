import React from 'react';
import PasswordAuthForm from '../../auth/PasswordAuthForm.jsx';

export function authModal(onLogin) {
  return <div className="overlay ss-auth-backdrop"><section className="ss-login-card" role="dialog" aria-modal="true" aria-label="SwiftStore account">
    <button className="ss-auth-x" type="button" data-act="dismiss" aria-label="Close">×</button>
    <PasswordAuthForm onLogin={onLogin}/>
  </section></div>;
}
