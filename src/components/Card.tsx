import type { Card as CardType, ColumnId, Member } from '../types';
import { COLUMNS } from '../types';
import { Badge, type BadgeTone, Button, Menu, MenuItem, Text } from '../ui';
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
  onMove: (card: CardType, column: ColumnId) => void;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Figma "TaskCard", plus a meta row. The title is a real button (Enter / Space opens the card),
 * clicking anywhere else on the card opens it too, and "Move to…" is the keyboard-friendly
 * alternative to dragging it between columns.
 */
export default function Card({ card, assignee, onOpen, onMove }: Props) {
  return (
    <li
      className={styles.card}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_MIME, card.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      // Browsers don't fire a click after a drag, so dragging won't open the card.
      onClick={() => onOpen(card)}
    >
      <button type="button" className={styles.open} aria-haspopup="dialog">
        <Text as="span" variant="body-sm" className={styles.title}>
          {card.title}
        </Text>
      </button>
      <div className={styles.meta}>
        <Badge tone={PRIORITY_TONE[card.priority]}>
          {card.priority}
          <span className="visually-hidden"> priority</span>
        </Badge>
        <Text as="span" variant="caption" tone="muted">
          {card.dueDate ? `Due ${formatDate(card.dueDate)}` : 'No due date'}
        </Text>
      </div>
      <div className={styles.assignee}>
        {assignee ? (
          <>
            <Text as="span" variant="caption" weight="medium">
              <span className="visually-hidden">Assigned to </span>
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
      {/* Own wrapper so using the menu doesn't also open the card. */}
      <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
        <Menu
          align="start"
          label={`Move “${card.title}” to`}
          trigger={(props) => (
            <Button {...props} variant="link" size="sm">
              Move to…
              <span className="visually-hidden"> — {card.title}</span>
            </Button>
          )}
        >
          {COLUMNS.filter((c) => c.id !== card.column).map((c) => (
            <MenuItem key={c.id} onSelect={() => onMove(card, c.id)}>
              {c.label}
            </MenuItem>
          ))}
        </Menu>
      </div>
    </li>
  );
}
