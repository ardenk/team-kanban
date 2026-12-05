import type { KeyboardEvent } from 'react';
import type { Card as CardType, Member } from '../types';
import { Badge, type BadgeTone, Text } from '../ui';
import styles from './Card.module.css';

export const DRAG_MIME = 'application/x-kanban-card';

const PRIORITY_TONE: Record<CardType['priority'], BadgeTone> = {
  High: 'priority-high',
  Medium: 'priority-medium',
  Low: 'priority-low',
};

interface Props {
  card: CardType;
  assignee: Member | null;
  onOpen: (card: CardType) => void;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Figma "TaskCard", plus a meta row. Click / Enter / Space opens it; drag to move it. */
export default function Card({ card, assignee, onOpen }: Props) {
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen(card);
    }
  }

  return (
    <article
      className={styles.card}
      draggable
      tabIndex={0}
      role="button"
      aria-label={`Open card: ${card.title}`}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_MIME, card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      // Browsers don't fire a click after a drag, so dragging won't open the card.
      onClick={() => onOpen(card)}
      onKeyDown={handleKeyDown}
    >
      <Text variant="body-sm" className={styles.title}>
        {card.title}
      </Text>
      <div className={styles.meta}>
        <Badge tone={PRIORITY_TONE[card.priority]}>{card.priority}</Badge>
        <Text as="span" variant="caption" tone="muted">
          {card.dueDate ? `Due ${formatDate(card.dueDate)}` : 'No due date'}
        </Text>
      </div>
      <div className={styles.assignee}>
        {assignee ? (
          <>
            <Text as="span" variant="caption" weight="medium">
              {assignee.displayName ?? assignee.email}
            </Text>
            {assignee.displayName && (
              <Text as="span" variant="caption" tone="muted" className={styles.email}>
                {assignee.email}
              </Text>
            )}
          </>
        ) : (
          <Text as="span" variant="caption" tone="muted">
            Unassigned
          </Text>
        )}
      </div>
    </article>
  );
}
