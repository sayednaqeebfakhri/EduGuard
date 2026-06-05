import type { FocusEvent } from 'react';

/** Stops browsers from reusing saved login credentials on non-login forms. */
export function preventAutofillOnFocus(e: FocusEvent<HTMLInputElement>) {
  e.currentTarget.readOnly = false;
}

export const autofillBlockProps = {
  autoComplete: 'off' as const,
  readOnly: true,
  onFocus: preventAutofillOnFocus,
};

export const registerPasswordProps = {
  autoComplete: 'new-password' as const,
  readOnly: true,
  onFocus: preventAutofillOnFocus,
};

/** Hidden fields that absorb browser autofill before real inputs (register / admin). */
export function AutofillDecoyFields() {
  return (
    <>
      <input
        type="text"
        name="prevent_autofill_username"
        autoComplete="username"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute opacity-0 h-0 w-0 overflow-hidden"
        defaultValue=""
      />
      <input
        type="password"
        name="prevent_autofill_password"
        autoComplete="current-password"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute opacity-0 h-0 w-0 overflow-hidden"
        defaultValue=""
      />
    </>
  );
}
