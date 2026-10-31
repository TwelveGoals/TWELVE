import type { AuthError } from '@supabase/supabase-js';

export type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.rateLimited'
  | 'auth.errors.weakPassword'
  | 'auth.errors.samePassword'
  | 'auth.errors.generic';

// Supabase error codes to messages we can show. Anything unexpected gets the generic message.
export function authErrorKey(error: AuthError): AuthErrorKey {
  switch (error.code) {
    case 'invalid_credentials':
      return 'auth.errors.invalidCredentials';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'auth.errors.rateLimited';
    case 'weak_password':
      return 'auth.errors.weakPassword';
    case 'same_password':
      return 'auth.errors.samePassword';
    default:
      return 'auth.errors.generic';
  }
}

// Where the link in the verification email returns to.
export function emailRedirectUrl() {
  return `${window.location.origin}/`;
}

// Where the link in the password reset email returns to.
export function resetRedirectUrl() {
  return `${window.location.origin}/reset-password`;
}

export function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
