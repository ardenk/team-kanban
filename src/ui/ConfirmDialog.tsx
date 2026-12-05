import { useId, type ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { Text } from './Text';

interface Props {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}

/** Yes/no confirmation. Focus starts on Cancel so a stray Enter doesn't confirm. */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel, destructive = true }: Props) {
  const descId = useId();
  return (
    <Modal
      title={title}
      size="sm"
      role="alertdialog"
      describedBy={descId}
      onClose={onCancel}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel} data-autofocus>
            Cancel
          </Button>
          <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Text id={descId} variant="body-sm" tone="muted">
        {message}
      </Text>
    </Modal>
  );
}
