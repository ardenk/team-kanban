import { describe, expect, it } from 'vitest';
import * as api from './api';
import { cardRow, fake, seed } from './test/fakeSupabase';
import type { CardDraft } from './types';

const draft: CardDraft = { title: 'Write tests', description: 'All of them', assignee: 'a@example.com', priority: 'High', dueDate: '2026-03-04' };

describe('fromRow', () => {
  it('maps database columns to a Card', () => {
    expect(api.fromRow(cardRow({ id: 'c1', title: 'T', description: 'D', assignee: 'a@b.c', priority: 'Low', due_date: '2026-05-06', column_id: 'done', sort_at: 'S' }) as unknown as api.CardRow)).toEqual({
      id: 'c1',
      title: 'T',
      description: 'D',
      assignee: 'a@b.c',
      priority: 'Low',
      dueDate: '2026-05-06',
      column: 'done',
      sortAt: 'S',
    });
  });

  it('turns a missing due date into "" and a null description into ""', () => {
    const card = api.fromRow(cardRow({ due_date: null, description: null }) as unknown as api.CardRow);
    expect(card.dueDate).toBe('');
    expect(card.description).toBe('');
  });
});

describe('creating cards', () => {
  it('inserts the card on the given board and column, and returns it', async () => {
    const card = await api.createCard('id-1', draft, 'in-progress', 'board-9');
    expect(fake.db.tables.cards).toHaveLength(1);
    expect(fake.db.tables.cards[0]).toMatchObject({
      id: 'id-1',
      title: 'Write tests',
      priority: 'High',
      assignee: 'a@example.com',
      due_date: '2026-03-04',
      column_id: 'in-progress',
      board_id: 'board-9',
    });
    expect(card).toMatchObject({ id: 'id-1', column: 'in-progress', dueDate: '2026-03-04' });
  });

  it('stores an empty due date as null and keeps an unassigned card unassigned', async () => {
    const card = await api.createCard('id-2', { ...draft, dueDate: '', assignee: null }, 'backlog', 'b');
    expect(fake.db.tables.cards[0]).toMatchObject({ due_date: null, assignee: null });
    expect(card).toMatchObject({ dueDate: '', assignee: null });
  });

  it('throws the database error', async () => {
    fake.db.failNext('cards', 'insert', 'row violates policy');
    await expect(api.createCard('x', draft, 'backlog', 'b')).rejects.toMatchObject({ message: 'row violates policy' });
    expect(fake.db.tables.cards ?? []).toHaveLength(0);
  });
});

describe('fetching cards', () => {
  it('returns only the board’s cards, oldest first', async () => {
    seed('cards', [
      cardRow({ id: 'late', board_id: 'b1', sort_at: '2026-02-01T00:00:00Z' }),
      cardRow({ id: 'other', board_id: 'b2' }),
      cardRow({ id: 'early', board_id: 'b1', sort_at: '2026-01-01T00:00:00Z' }),
    ]);
    const cards = await api.fetchCards('b1');
    expect(cards.map((c) => c.id)).toEqual(['early', 'late']);
  });

  it('throws when the query fails', async () => {
    fake.db.failNext('cards', 'select', 'offline');
    await expect(api.fetchCards('b1')).rejects.toMatchObject({ message: 'offline' });
  });
});

describe('editing cards', () => {
  it('updates the editable fields of just that card', async () => {
    seed('cards', [cardRow({ id: 'c1', title: 'Old' }), cardRow({ id: 'c2', title: 'Untouched' })]);
    const saved = await api.updateCard('c1', { ...draft, title: 'New', dueDate: '' });
    expect(saved).toMatchObject({ id: 'c1', title: 'New', dueDate: '' });
    expect(fake.db.tables.cards.find((r) => r.id === 'c1')).toMatchObject({ title: 'New', due_date: null });
    expect(fake.db.tables.cards.find((r) => r.id === 'c2')).toMatchObject({ title: 'Untouched' });
  });

  it('does not change the column (moving is separate)', async () => {
    seed('cards', [cardRow({ id: 'c1', column_id: 'done' })]);
    await api.updateCard('c1', draft);
    expect(fake.db.tables.cards[0].column_id).toBe('done');
  });

  it('throws if the card no longer exists', async () => {
    await expect(api.updateCard('gone', draft)).rejects.toBeTruthy();
  });
});

describe('moving cards', () => {
  it('changes only the column', async () => {
    seed('cards', [cardRow({ id: 'c1', title: 'Keep me', column_id: 'backlog' })]);
    const moved = await api.moveCard('c1', 'in-review');
    expect(moved).toMatchObject({ id: 'c1', title: 'Keep me', column: 'in-review' });
    expect(fake.db.calls.at(-1)?.payload).toEqual({ column_id: 'in-review' });
  });

  it('throws on failure', async () => {
    fake.db.failNext('cards', 'update', 'nope');
    await expect(api.moveCard('c1', 'done')).rejects.toMatchObject({ message: 'nope' });
  });
});

describe('deleting cards', () => {
  it('removes only that card', async () => {
    seed('cards', [cardRow({ id: 'c1' }), cardRow({ id: 'c2' })]);
    await api.deleteCard('c1');
    expect(fake.db.tables.cards.map((r) => r.id)).toEqual(['c2']);
  });

  it('throws on failure', async () => {
    fake.db.failNext('cards', 'delete', 'denied');
    await expect(api.deleteCard('c1')).rejects.toMatchObject({ message: 'denied' });
  });
});

describe('team members', () => {
  it('lists members sorted by display name, falling back to email', async () => {
    seed('team_members', [
      { email: 'z@example.com', display_name: 'Alice' },
      { email: 'b@example.com', display_name: null },
      { email: 'a@example.com', display_name: 'Zed' },
    ]);
    expect((await api.fetchMembers()).map((m) => m.email)).toEqual(['z@example.com', 'b@example.com', 'a@example.com']);
  });

  it('invites with a trimmed, lowercased email and a null blank name', async () => {
    await api.inviteMember('  New@Example.COM ', '   ');
    expect(fake.db.tables.team_members[0]).toEqual({ email: 'new@example.com', display_name: null });
  });

  it('explains a duplicate or invalid email in plain language', async () => {
    fake.db.failNext('team_members', 'insert', { message: 'dup', code: '23505' });
    await expect(api.inviteMember('a@b.c', '')).rejects.toThrow('That email is already on the team.');
    fake.db.failNext('team_members', 'insert', { message: 'check', code: '23514' });
    await expect(api.inviteMember('nope', '')).rejects.toThrow('Please enter a valid email address.');
  });

  it('renames the signed-in member (email matched case-insensitively)', async () => {
    seed('team_members', [{ email: 'me@example.com', display_name: null }]);
    await api.updateMyName('Me@Example.com', '  Mia ');
    expect(fake.db.tables.team_members[0].display_name).toBe('Mia');
  });

  it('errors if there is no membership row to rename', async () => {
    await expect(api.updateMyName('me@example.com', 'Mia')).rejects.toThrow('Could not find your team membership.');
  });

  it('reports whether an email is on the team', async () => {
    seed('team_members', [{ email: 'me@example.com', display_name: null }]);
    expect(await api.isTeamMember('ME@example.com')).toBe(true);
    expect(await api.isTeamMember('other@example.com')).toBe(false);
  });
});

describe('boards', () => {
  it('creates a board with a trimmed name, owned by the signed-in user', async () => {
    const board = await api.createBoard('  Roadmap  ');
    expect(board.name).toBe('Roadmap');
    expect(fake.db.tables.boards[0]).toMatchObject({ name: 'Roadmap', created_by: 'user-1' });
  });

  it('renames a board', async () => {
    seed('boards', [{ id: 'b1', name: 'Old', created_at: 'T' }]);
    expect(await api.renameBoard('b1', ' New ')).toEqual({ id: 'b1', name: 'New', createdAt: 'T' });
  });

  it('returns null for a board that does not exist, rather than throwing', async () => {
    expect(await api.fetchBoard('missing')).toBeNull();
  });

  it('deletes a board', async () => {
    seed('boards', [{ id: 'b1', name: 'X', created_at: 'T' }]);
    await api.deleteBoard('b1');
    expect(fake.db.tables.boards).toHaveLength(0);
  });

  it('lists boards oldest first', async () => {
    seed('boards', [
      { id: 'b2', name: 'Second', created_at: '2026-02-01' },
      { id: 'b1', name: 'First', created_at: '2026-01-01' },
    ]);
    expect((await api.fetchBoards()).map((b) => b.name)).toEqual(['First', 'Second']);
  });
});
