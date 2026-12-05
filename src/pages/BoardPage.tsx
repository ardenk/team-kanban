import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { COLUMNS, type Board, type Card, type CardDraft, type ColumnId } from '../types';
import { supabase } from '../supabase';
import * as api from '../api';
import { useTeam } from '../team';
import { navigate, paths } from '../router';
import { Button, ConfirmDialog, IconButton, Link, Text, useAnnounce } from '../ui';
import Column from '../components/Column';
const CardModal = lazy(() => import('../components/CardModal'));
const BoardFormModal = lazy(() => import('../components/BoardFormModal'));
import styles from './BoardPage.module.css';

// Exactly one modal can be open at a time: switching modes replaces the current one.
type ModalState =
  | { mode: 'add'; column: ColumnId }
  | { mode: 'edit'; card: Card }
  | { mode: 'confirm-delete'; card: Card }
  | { mode: 'rename-board' }
  | { mode: 'delete-board' }
  | null;

function upsert(cards: Card[], card: Card): Card[] {
  const i = cards.findIndex((c) => c.id === card.id);
  if (i === -1) return [...cards, card];
  const next = cards.slice();
  next[i] = card;
  return next;
}

export default function BoardPage({ boardId }: { boardId: string }) {
  const { email, members, findMember, reloadMembers } = useTeam();
  const [board, setBoard] = useState<Board | null | undefined>(undefined); // undefined = loading, null = not found
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const announce = useAnnounce();

  // Refresh the team list whenever the card form opens, so new teammates show up.
  useEffect(() => {
    if (modal?.mode === 'add' || modal?.mode === 'edit') reloadMembers();
  }, [modal, reloadMembers]);

  // If the card in an open modal is deleted (e.g. by a teammate), close the modal.
  const modalCardId = modal && 'card' in modal ? modal.card.id : null;
  const modalCardGone = modalCardId !== null && !loading && !cards.some((c) => c.id === modalCardId);
  useEffect(() => {
    if (modalCardGone) setModal(null);
  }, [modalCardGone]);

  const reload = useCallback(async () => {
    try {
      const [b, c] = await Promise.all([api.fetchBoard(boardId), api.fetchCards(boardId)]);
      setBoard(b);
      setCards(c);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this board.');
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    setLoading(true);
    setBoard(undefined);
    setCards([]);
    setModal(null);
    reload();
    const onCardChange = (row: api.CardRow) => setCards((prev) => upsert(prev, api.fromRow(row)));
    const channel = supabase
      .channel(`board-${boardId}`)
      // Inserts/updates can be filtered to this board; deletes can't (Realtime limitation),
      // but removing an id that isn't on this board is a no-op.
      .on<api.CardRow>('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` }, (p) => onCardChange(p.new))
      .on<api.CardRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` }, (p) => onCardChange(p.new))
      .on<api.CardRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'cards' }, (p) => {
        const id = (p.old as Partial<api.CardRow>).id;
        if (id) setCards((prev) => prev.filter((c) => c.id !== id));
      })
      .on<api.BoardRow>('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'boards', filter: `id=eq.${boardId}` }, (p) =>
        setBoard(api.boardFromRow(p.new)),
      )
      .on<api.BoardRow>('postgres_changes', { event: 'DELETE', schema: 'public', table: 'boards' }, (p) => {
        if ((p.old as Partial<api.BoardRow>).id === boardId) setBoard(null);
      })
      // Catch up on anything missed while (re)connecting.
      .subscribe((status) => status === 'SUBSCRIBED' && reload());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [boardId, reload]);

  // Run a change optimistically; on failure, show the error and resync from the server.
  async function mutate(optimistic: (prev: Card[]) => Card[], request: () => Promise<Card | void>) {
    setError(null);
    setCards(optimistic);
    try {
      const saved = await request();
      if (saved) setCards((prev) => upsert(prev, saved));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Your change was not saved.');
      reload();
    }
  }

  const columnLabel = (id: ColumnId) => COLUMNS.find((c) => c.id === id)?.label ?? id;

  function handleSave(draft: CardDraft, column: ColumnId) {
    if (modal?.mode === 'edit') {
      const card = modal.card;
      const moved = column !== card.column;
      mutate(
        (prev) =>
          prev.map((c) => (c.id === card.id ? { ...c, ...draft, ...(moved && { column, sortAt: new Date().toISOString() }) } : c)),
        async () => {
          const saved = await api.updateCard(card.id, draft);
          return moved ? api.moveCard(card.id, column) : saved;
        },
      );
      if (moved) announce(`Moved “${draft.title}” to ${columnLabel(column)}.`);
    } else {
      const id = crypto.randomUUID();
      const card: Card = { ...draft, id, column, sortAt: new Date().toISOString() };
      mutate((prev) => [...prev, card], () => api.createCard(id, draft, column, boardId));
      announce(`Added “${draft.title}” to ${columnLabel(column)}.`);
    }
    setModal(null);
  }

  // Ask before deleting. Replaces any open modal (e.g. the card form) rather than stacking on it.
  function requestDelete(id: string) {
    const card = cards.find((c) => c.id === id);
    if (card) setModal({ mode: 'confirm-delete', card });
  }

  function confirmDelete(id: string) {
    setModal(null);
    mutate((prev) => prev.filter((c) => c.id !== id), () => api.deleteCard(id));
  }

  // Used by drag-and-drop and by each card's "Move to…" menu.
  function moveCardTo(card: Card, column: ColumnId) {
    const current = cards.find((c) => c.id === card.id);
    if (!current || current.column === column) return;
    mutate(
      (prev) => upsert(prev, { ...current, column, sortAt: new Date().toISOString() }),
      () => api.moveCard(current.id, column),
    );
    announce(`Moved “${current.title}” to ${columnLabel(column)}.`);
  }

  function handleDrop(cardId: string, column: ColumnId) {
    const card = cards.find((c) => c.id === cardId);
    if (card) moveCardTo(card, column);
  }

  async function handleDeleteBoard() {
    setModal(null);
    try {
      await api.deleteBoard(boardId);
      navigate(paths.boards(), { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the board.');
    }
  }

  if (!loading && board === null) {
    return (
      <div className={styles.notFound}>
        <Text as="h1" variant="heading">
          This board doesn’t exist
        </Text>
        <Text variant="body-sm" tone="muted">
          It may have been deleted by a teammate.
        </Text>
        <Link href={paths.boards()} tone="nav">
          ← Back to boards
        </Link>
      </div>
    );
  }

  const sorted = [...cards].sort((a, b) => a.sortAt.localeCompare(b.sortAt));

  return (
    <>
      {/* Figma "Navbar" (Secondary): breadcrumb + board actions */}
      <div className={styles.subheader}>
        <nav className={styles.crumbs} aria-label="Breadcrumb">
          <Link href={paths.boards()} tone="muted">
            Boards
          </Link>
          <Text as="span" tone="muted">
            /
          </Text>
          <Text as="h1" variant="title" className={styles.title}>
            {board?.name ?? ' '}
          </Text>
          <Text as="span" variant="body-sm" tone="muted">
            {COLUMNS.length} columns
          </Text>
        </nav>
        {board && (
          <div className={styles.actions}>
            <Button variant="ghost" size="sm" onClick={() => setModal({ mode: 'rename-board' })}>
              Rename
            </Button>
            <Button variant="danger-link" size="sm" onClick={() => setModal({ mode: 'delete-board' })}>
              Delete board
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div className={styles.banner} role="alert">
          <span>
            <strong>Error:</strong> {error}
          </span>
          <IconButton icon="close" label="Dismiss" size={16} onClick={() => setError(null)} />
        </div>
      )}

      {loading ? (
        <p className={styles.loading}>Loading board…</p>
      ) : (
        <div className={styles.board}>
          {COLUMNS.map((col) => (
            <Column
              key={col.id}
              id={col.id}
              label={col.label}
              cards={sorted.filter((c) => c.column === col.id)}
              findMember={findMember}
              onDropCard={handleDrop}
              onOpenCard={(card) => setModal({ mode: 'edit', card })}
              onMoveCard={moveCardTo}
              onAddCard={(column) => setModal({ mode: 'add', column })}
            />
          ))}
        </div>
      )}

      <Suspense fallback={null}>
      {(modal?.mode === 'add' || modal?.mode === 'edit') && (
        <CardModal
          // Remount when switching cards so the form starts from that card's values.
          key={modal.mode === 'edit' ? modal.card.id : 'new'}
          initial={modal.mode === 'edit' ? modal.card : undefined}
          column={modal.mode === 'edit' ? modal.card.column : modal.column}
          columnLabel={modal.mode === 'add' ? columnLabel(modal.column) : undefined}
          members={members}
          defaultAssignee={email}
          onSave={handleSave}
          onDelete={modal.mode === 'edit' ? () => requestDelete(modal.card.id) : undefined}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.mode === 'confirm-delete' && (
        <ConfirmDialog
          title="Delete card?"
          message={`“${modal.card.title}” will be removed from the board for everyone. This can’t be undone.`}
          confirmLabel="Delete"
          onConfirm={() => confirmDelete(modal.card.id)}
          onCancel={() => setModal(null)}
        />
      )}

      {modal?.mode === 'rename-board' && board && (
        <BoardFormModal
          initialName={board.name}
          onSubmit={async (name) => {
            setBoard(await api.renameBoard(boardId, name));
            setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.mode === 'delete-board' && board && (
        <ConfirmDialog
          title="Delete board?"
          message={`“${board.name}” and all ${cards.length} of its card${cards.length === 1 ? '' : 's'} will be deleted for everyone. This can’t be undone.`}
          confirmLabel="Delete board"
          onConfirm={handleDeleteBoard}
          onCancel={() => setModal(null)}
        />
      )}
      </Suspense>
    </>
  );
}
