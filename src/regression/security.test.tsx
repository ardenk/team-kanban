/**
 * Regression tests for the security hardening (commit cc8a5a4): no account enumeration,
 * 8+ character passwords, friendly auth errors, and the database/header configuration.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthError } from '@supabase/supabase-js';
import AuthScreen from '../components/auth/AuthScreen';
import ResetPassword from '../components/auth/ResetPassword';
import { friendlyAuthError } from '../components/auth/authErrors';
import { fake } from '../test/fakeSupabase';
import { renderInRoot } from '../test/utils';

const root = join(__dirname, '..', '..');
/** The form's submit button (tabs can share its name). */
const submitButton = (name: string) => screen.getAllByRole('button', { name }).find((b) => (b as HTMLButtonElement).type === 'submit')!;
const authError = (code: string, message = 'raw message') => ({ code, message }) as AuthError;

describe('sign-in does not reveal whether an account exists', () => {
  async function requestMagicLink(email: string) {
    const user = userEvent.setup();
    renderInRoot(<AuthScreen />);
    await user.click(screen.getByRole('button', { name: 'Magic link' }));
    await user.type(screen.getByLabelText('Email Address'), email);
    await user.click(screen.getByRole('button', { name: 'Send magic link' }));
  }

  const NOTICE = 'If nobody@example.com has an account, a sign-in link is on its way.';

  it('shows the same message when a magic link was sent', async () => {
    await requestMagicLink('nobody@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(NOTICE);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each(['otp_disabled', 'signup_disabled'])('shows the same message, not an error, when Supabase says %s (unknown account)', async (code) => {
    fake.supabase.auth.signInWithOtp.mockResolvedValueOnce({ error: authError(code) });
    await requestMagicLink('nobody@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent(NOTICE);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never creates an account from the magic-link form', async () => {
    await requestMagicLink('nobody@example.com');
    await waitFor(() => expect(fake.supabase.auth.signInWithOtp).toHaveBeenCalled());
    expect(fake.supabase.auth.signInWithOtp.mock.calls[0][0]).toMatchObject({ options: { shouldCreateUser: false } });
  });

  it('still surfaces genuine failures such as rate limits', async () => {
    fake.supabase.auth.signInWithOtp.mockResolvedValueOnce({ error: authError('over_email_send_rate_limit') });
    await requestMagicLink('nobody@example.com');
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many emails have been sent recently');
  });

  it('password reset uses the same "if it has an account" wording', async () => {
    const user = userEvent.setup();
    renderInRoot(<AuthScreen />);
    await user.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await user.type(screen.getByLabelText('Email Address'), 'who@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('If who@example.com has an account, a reset link is on its way.');
  });
});

describe('passwords must be at least 8 characters', () => {
  it('sign up enforces it in the form and explains it', () => {
    // jsdom doesn't enforce minlength on submit (browsers do), so assert the attribute the browser acts on.
    renderInRoot(<AuthScreen initialView="signup" />);
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('minlength', '8');
    expect(password).toBeRequired();
    expect(password).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('sign up with a valid password calls Supabase and asks the user to confirm their email', async () => {
    const user = userEvent.setup();
    renderInRoot(<AuthScreen initialView="signup" />);
    await user.type(screen.getByLabelText('Email Address'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'long-enough-1');
    await user.click(submitButton('Sign up'));
    await waitFor(() => expect(fake.supabase.auth.signUp).toHaveBeenCalledOnce());
    expect(fake.supabase.auth.signUp.mock.calls[0][0]).toMatchObject({ email: 'new@example.com', password: 'long-enough-1' });
    expect(await screen.findByRole('status')).toHaveTextContent('Check your email for a confirmation link');
  });

  it('signing in does not apply the minimum (existing accounts may predate it)', () => {
    renderInRoot(<AuthScreen />);
    expect(screen.getByLabelText('Password')).not.toHaveAttribute('minlength');
  });

  it('the reset form enforces it on both fields', () => {
    renderInRoot(<ResetPassword onDone={() => {}} />);
    expect(screen.getByLabelText('New password')).toHaveAttribute('minlength', '8');
    expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('minlength', '8');
  });

  it('the reset form rejects mismatched passwords without calling Supabase', async () => {
    const user = userEvent.setup();
    renderInRoot(<ResetPassword onDone={() => {}} />);
    await user.type(screen.getByLabelText('New password'), 'password-one');
    await user.type(screen.getByLabelText('Confirm new password'), 'password-two');
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The passwords don’t match.');
    expect(fake.supabase.auth.updateUser).not.toHaveBeenCalled();
  });

  it('the reset form saves matching passwords and finishes', async () => {
    const user = userEvent.setup();
    let done = false;
    renderInRoot(<ResetPassword onDone={() => (done = true)} />);
    await user.type(screen.getByLabelText('New password'), 'password-one');
    await user.type(screen.getByLabelText('Confirm new password'), 'password-one');
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    await waitFor(() => expect(done).toBe(true));
    expect(fake.supabase.auth.updateUser).toHaveBeenCalledWith({ password: 'password-one' });
  });
});

describe('friendlyAuthError', () => {
  it.each([
    ['invalid_credentials', 'That email and password don’t match.'],
    ['email_not_confirmed', 'Confirm your email first.'],
    ['user_already_exists', 'An account with that email already exists.'],
    ['weak_password', 'at least 8 characters'],
    ['same_password', 'different from your current one'],
    ['over_request_rate_limit', 'Too many attempts.'],
    ['over_email_send_rate_limit', 'Too many emails'],
  ])('maps %s to plain language', (code, text) => {
    expect(friendlyAuthError(authError(code))).toContain(text);
  });

  it('falls back to the original message for unknown codes', () => {
    expect(friendlyAuthError(authError('something_new', 'Original text'))).toBe('Original text');
  });

  it('shows a wrong password as the friendly message', async () => {
    fake.supabase.auth.signInWithPassword.mockResolvedValueOnce({ error: authError('invalid_credentials') });
    const user = userEvent.setup();
    renderInRoot(<AuthScreen />);
    await user.type(screen.getByLabelText('Email Address'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'whatever1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password don’t match.');
  });
});

describe('database hardening migration', () => {
  const sql = readdirSync(join(root, 'supabase', 'migrations'))
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(root, 'supabase', 'migrations', f), 'utf8'))
    .join('\n');

  it('gives signed-out visitors (anon) no table access', () => {
    expect(sql).toMatch(/revoke all on public\.boards, public\.cards, public\.team_members from anon/);
  });

  it('removes TRUNCATE, REFERENCES and TRIGGER from signed-in users', () => {
    expect(sql).toMatch(/revoke truncate, references, trigger on public\.boards, public\.cards, public\.team_members from authenticated/);
  });

  it('requires a verified email for team membership', () => {
    expect(sql).toMatch(/u\.email_confirmed_at is not null/);
  });

  it('only lets people add cards as themselves', () => {
    expect(sql).toMatch(/created_by = \(select auth\.uid\(\)\)/);
  });

  it('keeps trigger functions off the API', () => {
    expect(sql).toMatch(/revoke execute on function private\.cards_before_update\(\)/);
    expect(sql).toMatch(/revoke execute on function private\.boards_before_update\(\)/);
  });

  it('enables row level security on every table', () => {
    for (const table of ['boards', 'cards', 'team_members']) expect(sql).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
  });
});

describe('security headers (vercel.json)', () => {
  const config = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const global = Object.fromEntries(config.headers.find((h) => h.source === '/(.*)')!.headers.map((h) => [h.key, h.value]));

  it('sets a restrictive Content-Security-Policy', () => {
    const csp = global['Content-Security-Policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
  });

  it('does not allow arbitrary inline or eval scripts', () => {
    const script = global['Content-Security-Policy'].split(';').find((d) => d.trim().startsWith('script-src'))!;
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
  });

  it('only talks to the project’s own Supabase origin', () => {
    const connect = global['Content-Security-Policy'].split(';').find((d) => d.trim().startsWith('connect-src'))!;
    const origins = connect.trim().split(/\s+/).slice(1);
    expect(origins.filter((o) => o.startsWith('http') || o.startsWith('ws'))).toEqual([expect.stringMatching(/^https:\/\/[a-z0-9]+\.supabase\.co$/), expect.stringMatching(/^wss:\/\/[a-z0-9]+\.supabase\.co$/)]);
  });

  it('sets the other standard hardening headers', () => {
    expect(global['X-Content-Type-Options']).toBe('nosniff');
    expect(global['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(global['Strict-Transport-Security']).toMatch(/max-age=\d{7,}/);
    expect(global['Permissions-Policy']).toContain('camera=()');
  });

  it('pins the inline theme script by hash, so the CSP does not need unsafe-inline', () => {
    // If someone edits the inline script in index.html, its hash changes and the page would break in production.
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    const inline = html.match(/<script>([\s\S]*?)<\/script>/)![1];
    const hash = createHash('sha256').update(inline).digest('base64');
    expect(global['Content-Security-Policy']).toContain(`'sha256-${hash}'`);
  });
});
