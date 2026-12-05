import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardModal from './CardModal';
import type { Card, Member } from '../types';

const members: Member[] = [
  { email: 'me@example.com', displayName: 'Me' },
  { email: 'sam@example.com', displayName: null },
];

const existing: Card = {
  id: 'c1',
  title: 'Existing',
  description: 'Details',
  assignee: 'sam@example.com',
  priority: 'Low',
  dueDate: '2026-04-05',
  column: 'in-review',
  sortAt: 'x',
};

function setup(props: Partial<React.ComponentProps<typeof CardModal>> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(<CardModal column="backlog" members={members} defaultAssignee="me@example.com" onSave={onSave} onClose={onClose} {...props} />);
  return { onSave, onClose, user: userEvent.setup() };
}

describe('CardModal: new card', () => {
  it('is titled with the column and starts with sensible defaults', () => {
    setup({ columnLabel: 'Backlog' });
    expect(screen.getByRole('dialog', { name: 'New card in Backlog' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Priority')).toHaveValue('Medium');
    expect(screen.getByLabelText('Status')).toHaveValue('backlog');
    expect(screen.getByLabelText(/Assignee/)).toHaveValue('me@example.com');
    expect(screen.getByLabelText(/Due date/)).toHaveValue('');
  });

  it('leaves the assignee blank if the current user is not in the member list', () => {
    setup({ defaultAssignee: 'stranger@example.com' });
    expect(screen.getByLabelText(/Assignee/)).toHaveValue('');
  });

  it('saves a trimmed draft with the chosen column', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Name'), '  Do the thing  ');
    await user.type(screen.getByLabelText('Description'), '  more  ');
    await user.selectOptions(screen.getByLabelText('Status'), 'done');
    await user.click(screen.getByRole('button', { name: 'Add card' }));
    expect(onSave).toHaveBeenCalledWith({ title: 'Do the thing', description: 'more', assignee: 'me@example.com', priority: 'Medium', dueDate: '' }, 'done');
  });

  it('sends null when unassigned', async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText('Name'), 'X');
    await user.selectOptions(screen.getByLabelText(/Assignee/), '');
    await user.click(screen.getByRole('button', { name: 'Add card' }));
    expect(onSave.mock.calls[0][0].assignee).toBeNull();
  });

  it('requires a name', async () => {
    const { onSave, user } = setup();
    expect(screen.getByLabelText('Name')).toBeRequired();
    await user.click(screen.getByRole('button', { name: 'Add card' }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('caps the name and description length', () => {
    setup();
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '200');
    expect(screen.getByLabelText('Description')).toHaveAttribute('maxlength', '5000');
  });

  it('does not offer delete', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Delete card' })).not.toBeInTheDocument();
  });

  it('closes on Cancel and Escape without saving', async () => {
    const { onClose, onSave, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('CardModal: existing card', () => {
  it('is pre-filled from the card, even if the assignee has no member row', () => {
    setup({ initial: existing, column: existing.column, members: [] });
    expect(screen.getByRole('dialog', { name: 'Card' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Existing');
    expect(screen.getByLabelText('Description')).toHaveValue('Details');
    expect(screen.getByLabelText('Priority')).toHaveValue('Low');
    expect(screen.getByLabelText('Status')).toHaveValue('in-review');
    expect(screen.getByLabelText(/Due date/)).toHaveValue('2026-04-05');
  });

  it('keeps an unassigned card unassigned instead of defaulting to the current user', () => {
    setup({ initial: { ...existing, assignee: null }, column: existing.column });
    expect(screen.getByLabelText(/Assignee/)).toHaveValue('');
  });

  it('offers Delete, which calls onDelete', async () => {
    const onDelete = vi.fn();
    const { user } = setup({ initial: existing, column: existing.column, onDelete });
    await user.click(screen.getByRole('button', { name: 'Delete card' }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('saves edits with a Save button', async () => {
    const { onSave, user } = setup({ initial: existing, column: existing.column });
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'Renamed');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Renamed', assignee: 'sam@example.com', priority: 'Low', dueDate: '2026-04-05' }), 'in-review');
  });
});
