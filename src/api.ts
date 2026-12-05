import { supabase } from './supabase';
import type { Board, Card, CardDraft, ColumnId, Member, Priority } from './types';

export interface CardRow {
  id: string;
  title: string;
  description: string;
  assignee: string | null;
  priority: Priority;
  due_date: string | null;
  column_id: ColumnId;
  sort_at: string;
}

const COLUMNS_SELECT = 'id, title, description, assignee, priority, due_date, column_id, sort_at';

export function fromRow(row: CardRow): Card {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    assignee: row.assignee,
    priority: row.priority,
    dueDate: row.due_date ?? '',
    column: row.column_id,
    sortAt: row.sort_at,
  };
}

function draftToRow(draft: CardDraft) {
  return {
    title: draft.title,
    description: draft.description,
    assignee: draft.assignee,
    priority: draft.priority,
    due_date: draft.dueDate || null,
  };
}

export async function fetchCards(boardId: string): Promise<Card[]> {
  const { data, error } = await supabase.from('cards').select(COLUMNS_SELECT).eq('board_id', boardId).order('sort_at');
  if (error) throw error;
  return (data as CardRow[]).map(fromRow);
}

export async function createCard(id: string, draft: CardDraft, column: ColumnId, boardId: string): Promise<Card> {
  const { data, error } = await supabase
    .from('cards')
    .insert({ id, ...draftToRow(draft), column_id: column, board_id: boardId })
    .select(COLUMNS_SELECT)
    .single();
  if (error) throw error;
  return fromRow(data as CardRow);
}

export async function updateCard(id: string, draft: CardDraft): Promise<Card> {
  const { data, error } = await supabase
    .from('cards')
    .update(draftToRow(draft))
    .eq('id', id)
    .select(COLUMNS_SELECT)
    .single();
  if (error) throw error;
  return fromRow(data as CardRow);
}

export async function moveCard(id: string, column: ColumnId): Promise<Card> {
  const { data, error } = await supabase
    .from('cards')
    .update({ column_id: column })
    .eq('id', id)
    .select(COLUMNS_SELECT)
    .single();
  if (error) throw error;
  return fromRow(data as CardRow);
}

export async function deleteCard(id: string): Promise<void> {
  const { error } = await supabase.from('cards').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchMembers(): Promise<Member[]> {
  const { data, error } = await supabase.from('team_members').select('email, display_name');
  if (error) throw error;
  return (data as { email: string; display_name: string | null }[])
    .map((r) => ({ email: r.email, displayName: r.display_name }))
    .sort((a, b) => (a.displayName ?? a.email).localeCompare(b.displayName ?? b.email));
}

export async function inviteMember(email: string, displayName: string): Promise<void> {
  const { error } = await supabase.from('team_members').insert({
    email: email.trim().toLowerCase(),
    display_name: displayName.trim() || null,
  });
  if (!error) return;
  if (error.code === '23505') throw new Error('That email is already on the team.');
  if (error.code === '23514') throw new Error('Please enter a valid email address.');
  throw error;
}

export async function updateMyName(email: string, displayName: string): Promise<void> {
  const { data, error } = await supabase
    .from('team_members')
    .update({ display_name: displayName.trim() || null })
    .eq('email', email.toLowerCase())
    .select('email');
  if (error) throw error;
  if (!data?.length) throw new Error('Could not find your team membership.');
}

export async function isTeamMember(email: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('team_members')
    .select('email')
    .eq('email', email.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

// ---------- Boards ----------

export interface BoardRow {
  id: string;
  name: string;
  created_at: string;
}

const BOARD_SELECT = 'id, name, created_at';

export function boardFromRow(row: BoardRow): Board {
  return { id: row.id, name: row.name, createdAt: row.created_at };
}

export async function fetchBoards(): Promise<Board[]> {
  const { data, error } = await supabase.from('boards').select(BOARD_SELECT).order('created_at');
  if (error) throw error;
  return (data as BoardRow[]).map(boardFromRow);
}

/** Returns null if the board doesn't exist (or isn't visible). */
export async function fetchBoard(id: string): Promise<Board | null> {
  const { data, error } = await supabase.from('boards').select(BOARD_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? boardFromRow(data as BoardRow) : null;
}

export async function createBoard(name: string): Promise<Board> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('boards')
    .insert({ name: name.trim(), created_by: auth.user?.id })
    .select(BOARD_SELECT)
    .single();
  if (error) throw error;
  return boardFromRow(data as BoardRow);
}

export async function renameBoard(id: string, name: string): Promise<Board> {
  const { data, error } = await supabase
    .from('boards')
    .update({ name: name.trim() })
    .eq('id', id)
    .select(BOARD_SELECT)
    .single();
  if (error) throw error;
  return boardFromRow(data as BoardRow);
}

/** Deletes the board and (via cascade) all of its cards. */
export async function deleteBoard(id: string): Promise<void> {
  const { error } = await supabase.from('boards').delete().eq('id', id);
  if (error) throw error;
}
