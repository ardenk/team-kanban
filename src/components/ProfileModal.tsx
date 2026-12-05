import { useId, useState, type FormEvent } from 'react';
import { Button, Field, Modal, Stack, TextInput } from '../ui';

interface Props {
  email: string;
  currentName: string;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}

export default function ProfileModal({ email, currentName, onSave, onClose }: Props) {
  const formId = useId();
  const [name, setName] = useState(currentName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSave(name);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your name.');
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Your profile"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} loading={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <Stack as="form" id={formId} onSubmit={handleSubmit}>
        <Field label="Name" hint="Shown on cards assigned to you. Leave blank to show your email instead." error={error}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="How teammates will see you" />
        </Field>
        <Field label="Email">
          <TextInput value={email} readOnly />
        </Field>
      </Stack>
    </Modal>
  );
}
