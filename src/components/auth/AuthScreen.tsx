import { useState, type FormEvent } from 'react';
import { supabase } from '../../supabase';
import { Button, ErrorMessage, Field, Link, SegmentedControl, Stack, Text, TextInput, type SegmentOption } from '../../ui';
import { paths } from '../../router';
import { usePageTitle } from '../../usePageTitle';
import { friendlyAuthError } from './authErrors';
import AuthLayout from './AuthLayout';

type Tab = 'password' | 'magic' | 'signup';
type View = Tab | 'forgot';

const TABS: SegmentOption<Tab>[] = [
  { value: 'password', label: 'Password' },
  { value: 'magic', label: 'Magic link' },
  { value: 'signup', label: 'Sign up' },
];

const SUBTITLES: Record<View, string> = {
  password: 'Sign in to manage your boards',
  magic: 'Get a sign-in link by email',
  signup: 'Create your account',
  forgot: 'Reset your password',
};

const redirectTo = () => window.location.origin;

export default function AuthScreen({ initialView = 'password' }: { initialView?: Tab }) {
  const [view, setView] = useState<View>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function go(next: View) {
    setView(next);
    setError(null);
    setNotice(null);
    setPassword('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    if (view === 'password') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(friendlyAuthError(error));
    } else if (view === 'magic') {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: redirectTo() },
      });
      // Same message whether or not an account exists, so this can't be used to probe emails.
      const unknownAccount = error?.code === 'otp_disabled' || error?.code === 'signup_disabled';
      if (error && !unknownAccount) setError(friendlyAuthError(error));
      else setNotice(`If ${email} has an account, a sign-in link is on its way.`);
    } else if (view === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
      if (error) setError(friendlyAuthError(error));
      else if (!data.session) setNotice('Check your email for a confirmation link, then sign in.');
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
      if (error) setError(friendlyAuthError(error));
      else setNotice(`If ${email} has an account, a reset link is on its way.`);
    }
    setBusy(false);
  }

  usePageTitle(`${view === 'signup' ? 'Sign up' : view === 'forgot' ? 'Reset password' : 'Sign in'} – Flowboard`);

  const needsPassword = view === 'password' || view === 'signup';
  const submitLabel = { password: 'Sign in', magic: 'Send magic link', signup: 'Sign up', forgot: 'Send reset link' }[view];

  return (
    <AuthLayout subtitle={SUBTITLES[view]}>
      <Stack gap={5}>
        {view !== 'forgot' && <SegmentedControl aria-label="Sign-in method" options={TABS} value={view} onChange={go} fullWidth />}

        <Stack as="form" onSubmit={handleSubmit}>
          <Field label="Email Address">
            <TextInput
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>

          {needsPassword && (
            <Field label="Password" hint={view === 'signup' ? 'At least 8 characters.' : undefined}>
              <TextInput
                type="password"
                autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
                minLength={view === 'signup' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          )}

          {view === 'password' && (
            <Button variant="brand-link" size="sm" style={{ alignSelf: 'flex-end' }} onClick={() => go('forgot')}>
              Forgot password?
            </Button>
          )}

          {error && (
            <ErrorMessage>{error}</ErrorMessage>
          )}
          {notice && (
            <Text variant="body-sm" tone="success" role="status">
              {notice}
            </Text>
          )}

          <Button variant="primary" type="submit" fullWidth loading={busy}>
            {busy ? 'Please wait…' : submitLabel}
          </Button>

          {view === 'forgot' && (
            <Button variant="link" size="sm" onClick={() => go('password')}>
              Back to sign in
            </Button>
          )}
        </Stack>
        <div style={{ textAlign: 'center' }}>
          <Link href={paths.boards()} tone="muted">
            ← Back to home
          </Link>
        </div>
      </Stack>
    </AuthLayout>
  );
}
