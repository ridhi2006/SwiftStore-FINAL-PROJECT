import { state } from './state.js';
import { validateAuthForm } from '../features/auth/validation.js';

export function registerValidationEvents({ closeAuthDialog }) {
  // Live validation after a field has been touched.
  document.addEventListener('input', event => {
    const form = event.target.closest('#auth-form');

    if (!form) return;

    validateAuthForm(form, false);
  });

  // Show an error after the user leaves a field.
  document.addEventListener('focusout', event => {
    const field = event.target;

    if (field.form?.id !== 'auth-form') return;

    field.dataset.touched = 'yes';

    validateAuthForm(field.form, false);
  }, true);

  // Revalidate checkbox fields when changed.
  document.addEventListener('change', event => {
    if (event.target.form?.id === 'auth-form') {
      event.target.dataset.touched = 'yes';
      validateAuthForm(event.target.form, false);
    }
  });


  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && state.auth && !document.querySelector('.ss-otp-backdrop')) {
      closeAuthDialog();
    }
  });
}
