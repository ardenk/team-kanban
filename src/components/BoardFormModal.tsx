import { useId, useState, type FormEvent } from 'react';
import { Button, Field, Modal, Stack, TextInput } from '../ui';

interface Props {
  /** Present when renaming. */
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}

/** Figma "Create board" modal; also used to rename a board. */
export default function BoardFormModal({ initialName, onSubmit, onClose }: Props) {
  const formId = useId();
  const renaming = initialName !== undefined;
  const [name, setName] = useState(initialName ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the board.');
      setBusy(false);
    }
  }

  return (
    <Modal
      title={renaming ? 'Rename board' : 'Create board'}
      size="sm"
      hideClose
      footerDivider={false}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId} loading={busy}>
            {renaming ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <Stack as="form" id={formId} onSubmit={handleSubmit}>
        <Field label="Board name" error={error}>
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Product Roadmap"
            maxLength={100}
            required
          />
        </Field>
      </Stack>
    </Modal>
  );
}
