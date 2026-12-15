import { state } from '../../app/state.js';

export function validateAuthForm(form, showAll = false) {
  const signup = state.auth === 'signup';

  const get = name => form.elements.namedItem(name);
  const pass = get('password')?.value || '';

  const tests = {
    name: () =>
      get('name')?.value.trim().length >= 2
        ? ''
        : 'Enter at least 2 characters.',

    email: () =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        get('email')?.value.trim() || ''
      )
        ? ''
        : 'Enter a valid email address.',

    password: () =>
      signup
        ? /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(pass)
          ? ''
          : 'Use 8+ characters, uppercase, lowercase and a number.'
        : pass.length
          ? ''
          : 'Enter your password.',

    confirmPassword: () =>
      get('confirmPassword')?.value === pass
        ? ''
        : 'Passwords do not match.',

    terms: () =>
      get('terms')?.checked
        ? ''
        : 'Please accept the demo terms.'
  };

  const fields = signup
    ? ['name','email','password','confirmPassword','terms']
    : ['email','password'];

  let valid = true;

  for (const name of fields) {
    const input = get(name);
    const message = tests[name]();

    if (message) valid = false;
    if (!input) continue;

    const display =
      showAll || input.dataset.touched === 'yes';

    input.setAttribute(
      'aria-invalid',
      display && !!message ? 'true' : 'false'
    );

    const error = form.querySelector(
      `[data-error-for="${name}"]`
    );

    if (error) {
      error.textContent = display ? message : '';
    }
  }

  return valid;
}

// Close modal without destroying the current session.
