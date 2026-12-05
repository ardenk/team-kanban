import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { memberLabel, type Member } from '../types';
import { Avatar, Button, Field, Modal, Stack, Text, TextInput } from '../ui';
import styles from './TeamModal.module.css';

interface Props {
  members: Member[];
  currentEmail: string;
  onOpen: () => void;
  onInvite: (email: string, displayName: string) => Promise<void>;
  onClose: () => void;
}

export default function TeamModal({ members, currentEmail, onOpen, onInvite, onClose }: Props) {
  const formId = useId();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // Refresh the list once when the dialog opens.
  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const invited = email.trim().toLowerCase();
      await onInvite(invited, name);
      setNotice(`Added ${invited}. Send them the app link so they can sign up with that email.`);
      setEmail('');
      setName('');
      emailRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that person.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Team"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Done
          </Button>
          <Button variant="primary" type="submit" form={formId} loading={busy}>
            {busy ? 'Adding…' : 'Add to team'}
          </Button>
        </>
      }
    >
      <ul className={styles.list}>
        {members.map((m) => (
          <li key={m.email} className={styles.member}>
            <Avatar name={memberLabel(m)} size="md" />
            <span className={styles.memberText}>
              <Text as="span" variant="body-sm" weight="medium">
                {memberLabel(m)}
                {m.email === currentEmail && (
                  <Text as="span" variant="body-sm" tone="muted">
                    {' '}
                    (you)
                  </Text>
                )}
              </Text>
              {m.displayName && (
                <Text as="span" variant="caption" tone="muted" className={styles.email}>
                  {m.email}
                </Text>
              )}
            </span>
          </li>
        ))}
      </ul>

      <Stack as="form" id={formId} onSubmit={handleSubmit}>
        <Text as="h3" variant="body-sm" weight="medium">
          Invite someone
        </Text>
        <Field label="Email" labelStyle="caps" error={error}>
          <TextInput
            ref={emailRef}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@example.com"
            required
            data-autofocus
          />
        </Field>
        <Field label="Name (optional)" labelStyle="caps" hint="Shown in the assignee list.">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </Field>
        {notice && (
          <Text variant="body-sm" tone="success">
            {notice}
          </Text>
        )}
      </Stack>
    </Modal>
  );
}
