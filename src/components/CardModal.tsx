import { useId, useState, type FormEvent } from 'react';
import { PRIORITIES, memberLabel, type Card, type CardDraft, type Member, type Priority } from '../types';
import { Button, DateInput, Field, Modal, Select, Stack, TextArea, TextInput } from '../ui';
import styles from './CardModal.module.css';

interface Props {
  initial?: Card;
  /** Shown in the title when adding, e.g. "New card in In Progress". */
  columnLabel?: string;
  members: Member[];
  defaultAssignee: string;
  onSave: (draft: CardDraft) => void;
  /** Only for existing cards. Swaps this form for the delete confirmation. */
  onDelete?: () => void;
  onClose: () => void;
}

/** Figma "AddCardModal". */
export default function CardModal({ initial, columnLabel, members, defaultAssignee, onSave, onDelete, onClose }: Props) {
  const formId = useId();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [assignee, setAssignee] = useState(
    initial ? (initial.assignee ?? '') : members.some((m) => m.email === defaultAssignee) ? defaultAssignee : '',
  );
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? 'Medium');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({ title: title.trim(), description: description.trim(), assignee, priority, dueDate });
  }

  return (
    <Modal
      title={initial ? 'Card' : columnLabel ? `New card in ${columnLabel}` : 'New card'}
      onClose={onClose}
      footerStart={
        onDelete && (
          <Button variant="danger-link" size="sm" onClick={onDelete}>
            Delete card
          </Button>
        )
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {initial ? 'Save' : 'Add card'}
          </Button>
        </>
      }
    >
      <Stack as="form" id={formId} onSubmit={handleSubmit}>
        <Field label="Name">
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter card name..."
            maxLength={200}
            required
          />
        </Field>
        <Field label="Description" labelStyle="caps">
          <TextArea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a description..."
            maxLength={5000}
          />
        </Field>
        <div className={styles.row}>
          <Field label="Priority" labelStyle="caps">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due date (optional)" labelStyle="caps">
            <DateInput value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Assignee" labelStyle="caps">
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} required>
            <option value="" disabled>
              Choose a team member…
            </option>
            {members.map((m) => (
              <option key={m.email} value={m.email}>
                {memberLabel(m)}
              </option>
            ))}
          </Select>
        </Field>
      </Stack>
    </Modal>
  );
}
