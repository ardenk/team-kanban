import { describe, expect, it, beforeEach } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BoardPage from './BoardPage';
import { cardRow, fake, seed } from '../test/fakeSupabase';
import { renderAsMember } from '../test/utils';

const BOARD_ID = '11111111-1111-4111-8111-111111111111';

function column(name: string) {
  return screen.getByRole('region', { name: new RegExp(`^${name}`) });
}
const titlesIn = (name: string) =>
  within(column(name))
    .queryAllByRole('listitem')
    .map((li) => within(li).getAllByRole('button')[0].textContent);

async function renderBoard() {
  renderAsMember(<BoardPage boardId={BOARD_ID} />);
  await screen.findByRole('heading', { level: 1, name: 'Sprint' });
}

beforeEach(() => {
  seed('boards', [{ id: BOARD_ID, name: 'Sprint', created_at: '2026-01-01T00:00:00Z' }]);
  seed('team_members', [
    { email: 'me@example.com', display_name: 'Me' },
    { email: 'sam@example.com', display_name: 'Sam' },
  ]);
  seed('cards', [
    cardRow({ id: 'c1', board_id: BOARD_ID, title: 'Design logo', column_id: 'backlog', sort_at: '2026-01-01T00:00:00Z' }),
    cardRow({ id: 'c2', board_id: BOARD_ID, title: 'Ship it', column_id: 'in-progress', priority: 'High', assignee: 'sam@example.com', due_date: '2026-03-04', sort_at: '2026-01-02T00:00:00Z' }),
  ]);
});

describe('board', () => {
  it('shows the four columns with their cards and counts', async () => {
    await renderBoard();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Backlog', 'In Progress', 'In Review', 'Done']);
    expect(titlesIn('Backlog')).toEqual(['Design logo']);
    expect(titlesIn('In Progress')).toEqual(['Ship it']);
    expect(within(column('In Review')).getByText('No cards yet')).toBeInTheDocument();
  });

  it('only loads cards from this board', async () => {
    seed('cards', [
      cardRow({ id: 'mine', board_id: BOARD_ID, title: 'Mine' }),
      cardRow({ id: 'theirs', board_id: 'other-board', title: 'Not mine' }),
    ]);
    await renderBoard();
    expect(screen.getByText('Mine')).toBeInTheDocument();
    expect(screen.queryByText('Not mine')).not.toBeInTheDocument();
  });

  it('shows a not-found page when the board does not exist', async () => {
    seed('boards', []);
    renderAsMember(<BoardPage boardId={BOARD_ID} />);
    expect(await screen.findByRole('heading', { name: 'This board doesn’t exist' })).toBeInTheDocument();
  });

  it('shows the card’s priority, due date and assignee', async () => {
    await renderBoard();
    const card = screen.getByText('Ship it').closest('li')!;
    expect(within(card).getByText(/High/)).toBeInTheDocument();
    expect(within(card).getByText(/Due Mar 4, 2026/)).toBeInTheDocument();
    expect(within(card).getByText('Sam')).toBeInTheDocument();
    expect(within(screen.getByText('Design logo').closest('li')!).getByText('Unassigned')).toBeInTheDocument();
    expect(within(screen.getByText('Design logo').closest('li')!).getByText('No due date')).toBeInTheDocument();
  });
});

describe('creating a card', () => {
  it('adds it to the column whose "Add card" was pressed and saves it to the board', async () => {
    const user = userEvent.setup();
    await renderBoard();

    await user.click(within(column('In Review')).getByRole('button', { name: 'Add card' }));
    const dialog = await screen.findByRole('dialog', { name: 'New card in In Review' });
    await user.type(within(dialog).getByLabelText('Name'), '  Review PR  ');
    await user.type(within(dialog).getByLabelText('Description'), 'Check the diff');
    await user.selectOptions(within(dialog).getByLabelText('Priority'), 'High');
    await user.click(within(dialog).getByRole('button', { name: 'Add card' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(titlesIn('In Review')).toEqual(['Review PR']); // shown immediately, trimmed
    await waitFor(() => expect(fake.db.tables.cards).toHaveLength(3));
    expect(fake.db.tables.cards.at(-1)).toMatchObject({
      title: 'Review PR',
      description: 'Check the diff',
      priority: 'High',
      column_id: 'in-review',
      board_id: BOARD_ID,
      assignee: 'me@example.com', // defaults to the current user
    });
  });

  it('can be created unassigned and without a due date', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(within(column('Backlog')).getByRole('button', { name: 'Add card' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Loose end');
    await user.selectOptions(within(dialog).getByLabelText(/Assignee/), '');
    await user.click(within(dialog).getByRole('button', { name: 'Add card' }));
    await waitFor(() => expect(fake.db.tables.cards).toHaveLength(3));
    expect(fake.db.tables.cards.at(-1)).toMatchObject({ assignee: null, due_date: null });
  });

  it('does not create a card without a name', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(within(column('Backlog')).getByRole('button', { name: 'Add card' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Add card' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(fake.db.tables.cards).toHaveLength(2);
  });

  it('cancelling creates nothing', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(within(column('Backlog')).getByRole('button', { name: 'Add card' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Never mind');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Never mind')).not.toBeInTheDocument();
    expect(fake.db.tables.cards).toHaveLength(2);
  });

  it('removes the card again and shows the error when the save fails', async () => {
    const user = userEvent.setup();
    await renderBoard();
    fake.db.failNext('cards', 'insert', 'permission denied');
    await user.click(within(column('Backlog')).getByRole('button', { name: 'Add card' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Doomed');
    await user.click(within(dialog).getByRole('button', { name: 'Add card' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied');
    await waitFor(() => expect(screen.queryByText('Doomed')).not.toBeInTheDocument()); // resynced from the server
  });
});

describe('editing a card', () => {
  it('opens with the card’s values, and saves changes', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Ship it' }));
    const dialog = await screen.findByRole('dialog', { name: 'Card' });
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Ship it');
    expect(within(dialog).getByLabelText('Priority')).toHaveValue('High');
    expect(within(dialog).getByLabelText(/Assignee/)).toHaveValue('sam@example.com');
    expect(within(dialog).getByLabelText('Status')).toHaveValue('in-progress');

    await user.clear(within(dialog).getByLabelText('Name'));
    await user.type(within(dialog).getByLabelText('Name'), 'Ship it today');
    await user.selectOptions(within(dialog).getByLabelText('Priority'), 'Low');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(titlesIn('In Progress')).toEqual(['Ship it today']);
    await waitFor(() => expect(fake.db.tables.cards.find((r) => r.id === 'c2')).toMatchObject({ title: 'Ship it today', priority: 'Low', column_id: 'in-progress' }));
  });

  it('can clear the due date and the assignee', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Ship it' }));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText(/Due date/));
    await user.selectOptions(within(dialog).getByLabelText(/Assignee/), '');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fake.db.tables.cards.find((r) => r.id === 'c2')).toMatchObject({ due_date: null, assignee: null }));
  });

  it('opens when the card body (not just the title) is clicked', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByText('No due date'));
    expect(await screen.findByRole('dialog', { name: 'Card' })).toBeInTheDocument();
  });

  it('changing the Status field moves the card to that column', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Design logo' }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'done');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(titlesIn('Done')).toEqual(['Design logo']);
    expect(titlesIn('Backlog')).toEqual([]);
    await waitFor(() => expect(fake.db.tables.cards.find((r) => r.id === 'c1')?.column_id).toBe('done'));
  });

  it('shows the error and restores the old title when the save fails', async () => {
    const user = userEvent.setup();
    await renderBoard();
    fake.db.failNext('cards', 'update', 'row is locked');
    await user.click(screen.getByRole('button', { name: 'Ship it' }));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText('Name'));
    await user.type(within(dialog).getByLabelText('Name'), 'Renamed');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('row is locked');
    await waitFor(() => expect(titlesIn('In Progress')).toEqual(['Ship it']));
  });
});

describe('moving a card', () => {
  it('moves via the "Move to…" menu, excluding the current column', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: /Move to….*Design logo/ }));
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['In Progress', 'In Review', 'Done']);
    await user.click(within(menu).getByRole('menuitem', { name: 'In Review' }));

    expect(titlesIn('In Review')).toEqual(['Design logo']);
    expect(titlesIn('Backlog')).toEqual([]);
    await waitFor(() => expect(fake.db.tables.cards.find((r) => r.id === 'c1')?.column_id).toBe('in-review'));
  });

  it('moving a card does not also open it', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: /Move to….*Design logo/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('moves via drag and drop', async () => {
    await renderBoard();
    const data: Record<string, string> = {};
    const dataTransfer = {
      setData: (k: string, v: string) => (data[k] = v),
      getData: (k: string) => data[k] ?? '',
      get types() {
        return Object.keys(data);
      },
      effectAllowed: '',
      dropEffect: '',
    };
    fireEvent.dragStart(screen.getByText('Design logo').closest('li')!, { dataTransfer });
    fireEvent.dragOver(column('Done'), { dataTransfer });
    fireEvent.drop(column('Done'), { dataTransfer });

    expect(titlesIn('Done')).toEqual(['Design logo']);
    await waitFor(() => expect(fake.db.tables.cards.find((r) => r.id === 'c1')?.column_id).toBe('done'));
  });

  it('puts a moved card at the end of its new column', async () => {
    const user = userEvent.setup();
    seed('cards', [
      cardRow({ id: 'a', board_id: BOARD_ID, title: 'Existing', column_id: 'done', sort_at: '2026-01-01T00:00:00Z' }),
      cardRow({ id: 'b', board_id: BOARD_ID, title: 'Newcomer', column_id: 'backlog', sort_at: '2025-01-01T00:00:00Z' }),
    ]);
    await renderBoard();
    await user.click(screen.getByRole('button', { name: /Move to….*Newcomer/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(titlesIn('Done')).toEqual(['Existing', 'Newcomer']);
  });

  it('puts the card back and shows an error when the move fails', async () => {
    const user = userEvent.setup();
    await renderBoard();
    fake.db.failNext('cards', 'update', 'move rejected');
    await user.click(screen.getByRole('button', { name: /Move to….*Design logo/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('move rejected');
    await waitFor(() => expect(titlesIn('Backlog')).toEqual(['Design logo']));
    expect(titlesIn('Done')).toEqual([]);
  });

  it('announces the move to screen readers', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: /Move to….*Design logo/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Done' }));
    expect(screen.getByRole('status')).toHaveTextContent('Moved “Design logo” to Done.');
  });
});

describe('deleting a card', () => {
  async function openDeleteDialog(title: string) {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: title }));
    const edit = await screen.findByRole('dialog', { name: 'Card' });
    await user.click(within(edit).getByRole('button', { name: 'Delete card' }));
    return { user, confirm: await screen.findByRole('alertdialog', { name: 'Delete card?' }) };
  }

  it('asks first, and deletes only after confirmation', async () => {
    await renderBoard();
    const { user, confirm } = await openDeleteDialog('Design logo');
    expect(confirm).toHaveTextContent('“Design logo” will be removed from the board for everyone.');
    expect(fake.db.tables.cards).toHaveLength(2); // nothing yet

    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('Design logo')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(fake.db.tables.cards.map((r) => r.id)).toEqual(['c2']));
  });

  it('keeps the card when the confirmation is cancelled', async () => {
    await renderBoard();
    const { user, confirm } = await openDeleteDialog('Design logo');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('Design logo')).toBeInTheDocument();
    expect(fake.db.tables.cards).toHaveLength(2);
  });

  it('keeps the card when Escape is pressed on the confirmation', async () => {
    await renderBoard();
    const { user } = await openDeleteDialog('Design logo');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fake.db.tables.cards).toHaveLength(2);
  });

  it('brings the card back and shows an error when the delete fails', async () => {
    await renderBoard();
    fake.db.failNext('cards', 'delete', 'cannot delete');
    const { user, confirm } = await openDeleteDialog('Design logo');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot delete');
    await waitFor(() => expect(screen.getByText('Design logo')).toBeInTheDocument());
  });
});

describe('live updates from teammates', () => {
  it('shows a card added by someone else', async () => {
    await renderBoard();
    act(() => fake.emit('cards', 'INSERT', { new: cardRow({ id: 'new', board_id: BOARD_ID, title: 'From Sam', column_id: 'done' }) }));
    expect(titlesIn('Done')).toEqual(['From Sam']);
  });

  it('shows an edit or move made by someone else', async () => {
    await renderBoard();
    act(() => fake.emit('cards', 'UPDATE', { new: cardRow({ id: 'c1', board_id: BOARD_ID, title: 'Design logo v2', column_id: 'in-review' }) }));
    expect(titlesIn('In Review')).toEqual(['Design logo v2']);
    expect(titlesIn('Backlog')).toEqual([]);
  });

  it('removes a card deleted by someone else', async () => {
    await renderBoard();
    act(() => fake.emit('cards', 'DELETE', { old: { id: 'c1' } }));
    expect(screen.queryByText('Design logo')).not.toBeInTheDocument();
  });

  it('closes the card form if its card is deleted by someone else', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Design logo' }));
    await screen.findByRole('dialog');
    act(() => fake.emit('cards', 'DELETE', { old: { id: 'c1' } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows a board renamed by someone else, and the not-found page when it is deleted', async () => {
    await renderBoard();
    act(() => fake.emit('boards', 'UPDATE', { new: { id: BOARD_ID, name: 'Renamed', created_at: 'T' } }));
    expect(screen.getByRole('heading', { level: 1, name: 'Renamed' })).toBeInTheDocument();
    act(() => fake.emit('boards', 'DELETE', { old: { id: BOARD_ID } }));
    expect(await screen.findByRole('heading', { name: 'This board doesn’t exist' })).toBeInTheDocument();
  });

  it('stops listening when the page goes away', async () => {
    const { unmount } = renderAsMember(<BoardPage boardId={BOARD_ID} />);
    await screen.findByRole('heading', { level: 1, name: 'Sprint' });
    unmount();
    expect(fake.db.channels).toHaveLength(0);
  });
});

describe('board actions', () => {
  it('renames the board', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Rename' }));
    const dialog = await screen.findByRole('dialog', { name: 'Rename board' });
    const input = within(dialog).getByLabelText('Board name');
    await user.clear(input);
    await user.type(input, 'Sprint 2');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sprint 2' })).toBeInTheDocument();
    expect(fake.db.tables.boards[0].name).toBe('Sprint 2');
  });

  it('deletes the board after confirmation, saying how many cards go with it', async () => {
    const user = userEvent.setup();
    await renderBoard();
    await user.click(screen.getByRole('button', { name: 'Delete board' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete board?' });
    expect(confirm).toHaveTextContent('“Sprint” and all 2 of its cards will be deleted for everyone.');
    await user.click(within(confirm).getByRole('button', { name: 'Delete board' }));
    await waitFor(() => expect(fake.db.tables.boards).toHaveLength(0));
  });
});
