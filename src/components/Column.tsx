import { useId, useState, type DragEvent } from 'react';
import type { Card as CardType, ColumnId, Member } from '../types';
import { Badge, Button, EmptyState, Text, cx } from '../ui';
import Card, { DRAG_MIME } from './Card';
import styles from './Column.module.css';

interface Props {
  id: ColumnId;
  label: string;
  cards: CardType[];
  findMember: (email: string | null) => Member | null;
  onDropCard: (cardId: string, column: ColumnId) => void;
  onOpenCard: (card: CardType) => void;
  onMoveCard: (card: CardType, column: ColumnId) => void;
  onAddCard: (column: ColumnId) => void;
}

/** Figma "Status Column". */
export default function Column({ id, label, cards, findMember, onDropCard, onOpenCard, onMoveCard, onAddCard }: Props) {
  const [isOver, setIsOver] = useState(false);
  const headingId = useId();

  function handleDragOver(e: DragEvent) {
    if (!e.dataTransfer.types.includes(DRAG_MIME)) return;
    e.preventDefault(); // allow drop
    e.dataTransfer.dropEffect = 'move';
    setIsOver(true);
  }

  function handleDragLeave(e: DragEvent) {
    // Ignore leave events fired when moving over child elements.
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOver(false);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setIsOver(false);
    const cardId = e.dataTransfer.getData(DRAG_MIME);
    if (cardId) onDropCard(cardId, id);
  }

  return (
    <section
      className={cx(styles.column, isOver && styles.over)}
      aria-labelledby={headingId}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.header}>
        <Text as="h2" id={headingId} variant="body-sm" weight="medium">
          {label}
        </Text>
        <Badge>
          {cards.length}
          <span className="visually-hidden"> {cards.length === 1 ? 'card' : 'cards'}</span>
        </Badge>
      </div>

      {cards.length === 0 ? (
        <EmptyState>No cards yet</EmptyState>
      ) : (
        <ul className={styles.cards}>
          {cards.map((card) => (
            <Card key={card.id} card={card} assignee={findMember(card.assignee)} onOpen={onOpenCard} onMove={onMoveCard} />
          ))}
        </ul>
      )}

      <Button variant="link" size="sm" icon="plus" className={styles.add} onClick={() => onAddCard(id)}>
        Add card
      </Button>
    </section>
  );
}
