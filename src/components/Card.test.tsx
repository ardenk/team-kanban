import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Card from './Card';
import type { Card as CardType } from '../types';

const card: CardType = { id: 'c1', title: 'Fix login', description: '', assignee: 'sam@example.com', priority: 'High', dueDate: '2026-03-04', column: 'backlog', sortAt: 'x' };

function setup(over: Partial<CardType> = {}, assignee: React.ComponentProps<typeof Card>['assignee'] = { email: 'sam@example.com', displayName: 'Sam' }) {
  const onOpen = vi.fn();
  const onMove = vi.fn();
  render(
    <ul>
      <Card card={{ ...card, ...over }} assignee={assignee} onOpen={onOpen} onMove={onMove} />
    </ul>,
  );
  return { onOpen, onMove, user: userEvent.setup() };
}

describe('Card', () => {
  it('opens from its title button with the keyboard (Enter and Space)', async () => {
    const { onOpen, user } = setup();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Fix login' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }));
  });

  it('says "priority" and "Assigned to" to screen readers, not just the colour/position', () => {
    setup();
    expect(screen.getByText('High').parentElement).toHaveTextContent('High priority');
    expect(screen.getByText('Assigned to')).toHaveClass('visually-hidden');
  });

  it('shows the due date, or says there is none', () => {
    setup();
    expect(screen.getByText('Due Mar 4, 2026')).toBeInTheDocument();
    setup({ id: 'c2', dueDate: '' });
    expect(screen.getByText('No due date')).toBeInTheDocument();
  });

  it('shows name and email when the assignee has a display name, and just the email otherwise', () => {
    setup();
    expect(screen.getByText('Sam')).toBeInTheDocument();
    expect(screen.getByText('sam@example.com')).toBeInTheDocument();
  });

  it('says Unassigned when there is no assignee', () => {
    setup({ assignee: null }, null);
    expect(screen.getByText('Unassigned')).toBeInTheDocument();
  });

  it('is draggable', () => {
    setup();
    expect(screen.getByRole('listitem')).toHaveAttribute('draggable', 'true');
  });

  it('"Move to…" lists the other three columns and reports the choice', async () => {
    const { onMove, user } = setup({ column: 'in-progress' });
    await user.click(screen.getByRole('button', { name: /Move to…/ }));
    const items = within(screen.getByRole('menu', { name: 'Move “Fix login” to' })).getAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual(['Backlog', 'In Review', 'Done']);
    await user.click(items[2]);
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), 'done');
  });

  it('using the menu does not open the card', async () => {
    const { onOpen, user } = setup();
    await user.click(screen.getByRole('button', { name: /Move to…/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(onOpen).not.toHaveBeenCalled();
  });
});
