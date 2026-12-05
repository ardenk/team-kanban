export interface Board {
  id: string;
  name: string;
  createdAt: string;
}

export type ColumnId = 'backlog' | 'in-progress' | 'in-review' | 'done';
export type Priority = 'High' | 'Medium' | 'Low';

export interface Card {
  id: string;
  title: string;
  description: string;
  assignee: string | null; // team member's email; null = unassigned
  priority: Priority;
  dueDate: string; // YYYY-MM-DD, or "" when no due date is set
  column: ColumnId;
  sortAt: string; // ISO timestamp; orders cards within a column
}

export type CardDraft = Pick<Card, 'title' | 'description' | 'priority' | 'dueDate'> & { assignee: string | null };

export interface Member {
  email: string;
  displayName: string | null;
}

export function memberLabel(m: Member): string {
  return m.displayName ?? m.email;
}

export const COLUMNS: { id: ColumnId; label: string }[] = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'in-review', label: 'In Review' },
  { id: 'done', label: 'Done' },
];

export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];
