import type { AuthError } from '@supabase/supabase-js';

/** Turn Supabase auth errors into plain-language messages. */
export function friendlyAuthError(error: AuthError): string {
  switch (error.code) {
    case 'over_email_send_rate_limit':
      return 'Too many emails have been sent recently. Try again in about an hour, or sign in with your password.';
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a minute and try again.';
    case 'invalid_credentials':
      return 'That email and password don’t match.';
    case 'email_not_confirmed':
      return 'Confirm your email first. Check your inbox for the link.';
    case 'otp_disabled':
    case 'signup_disabled':
      return 'There’s no account with that email yet. Use the Sign up tab first.';
    case 'user_already_exists':
      return 'An account with that email already exists. Sign in instead.';
    case 'weak_password':
      return 'Choose a stronger password (at least 6 characters).';
    case 'same_password':
      return 'Choose a password different from your current one.';
    default:
      return error.message;
  }
}
