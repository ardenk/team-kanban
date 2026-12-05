import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import * as api from '../api';
import type { Board } from '../types';
import { navigate, paths } from '../router';
import { Button, EmptyState, ErrorMessage, Link, Text } from '../ui';
const BoardFormModal = lazy(() => import('../components/BoardFormModal'));
import styles from './BoardsPage.module.css';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Figma "Homepage": My Boards. */
export default function BoardsPage() {
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setBoards(await api.fetchBoards());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load boards.');
    }
  }, []);

  useEffect(() => {
    load();
    const channel = supabase
      .channel('boards-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'boards' }, () => load())
      .subscribe((status) => status === 'SUBSCRIBED' && load());
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Text as="h1" variant="title" className={styles.heading}>
          My Boards
        </Text>
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
          New Board
        </Button>
      </div>

      {error && (
        <ErrorMessage>{error}</ErrorMessage>
      )}

      {boards === null ? (
        <Text variant="body-sm" tone="muted">
          Loading boards…
        </Text>
      ) : boards.length === 0 ? (
        <EmptyState icon="plus">No boards yet. Create one to get started.</EmptyState>
      ) : (
        <ul className={styles.grid}>
          {boards.map((b) => (
            <li key={b.id}>
              <Link href={paths.board(b.id)} className={styles.tile}>
                <Text as="span" variant="heading" className={styles.tileTitle}>
                  {b.name}
                </Text>
                <Text as="span" variant="body-sm" tone="muted" weight="medium">
                  {formatDate(b.createdAt)}
                </Text>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Suspense fallback={null}>
      {creating && (
        <BoardFormModal
          onSubmit={async (name) => {
            const board = await api.createBoard(name);
            setCreating(false);
            navigate(paths.board(board.id));
          }}
          onClose={() => setCreating(false)}
        />
      )}
      </Suspense>
    </div>
  );
}
