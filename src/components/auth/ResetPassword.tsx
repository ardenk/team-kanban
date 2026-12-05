import { useState, type FormEvent } from 'react';
import { supabase } from '../../supabase';
import { Button, ErrorMessage, Field, Stack, TextInput } from '../../ui';
import { friendlyAuthError } from './authErrors';
import AuthLayout from './AuthLayout';

/** Shown after following a password-reset link (Supabase PASSWORD_RECOVERY event). */
export default function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('The passwords don’t match.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(friendlyAuthError(error));
    else onDone();
  }

  return (
    <AuthLayout subtitle="Choose a new password">
      <Stack as="form" onSubmit={handleSubmit}>
        <Field label="New password" hint="At least 8 characters.">
          <TextInput type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Field label="Confirm new password">
          <TextInput type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </Field>
        {error && (
          <ErrorMessage>{error}</ErrorMessage>
        )}
        <Button variant="primary" type="submit" fullWidth loading={busy}>
          {busy ? 'Saving…' : 'Save new password'}
        </Button>
      </Stack>
    </AuthLayout>
  );
}
