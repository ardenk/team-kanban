import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconButton } from './IconButton';
import { cx } from './cx';
import styles from './Modal.module.css';

interface Props {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Right-aligned footer content (e.g. Cancel / Save). Rendered under a divider. */
  footer?: ReactNode;
  /** Left-aligned footer content (e.g. "Delete card"). */
  footerStart?: ReactNode;
  size?: 'md' | 'sm';
  /** Use 'alertdialog' for confirmations. */
  role?: 'dialog' | 'alertdialog';
  /** Id of an element describing the dialog (for alertdialogs). */
  describedBy?: string;
  /** Hide the ✕ (Escape and backdrop still close). */
  hideClose?: boolean;
  /** Divider above the footer (default true). */
  footerDivider?: boolean;
}

const FOCUSABLE = 'input:not([disabled]):not([readonly]), select, textarea, button:not([disabled])';

/**
 * The one modal shell. Escape and backdrop clicks close it; focus moves into it on open
 * (to [data-autofocus] if present, else the first field) and returns to the trigger on close.
 */
export function Modal({ title, onClose, children, footer, footerStart, size = 'md', role = 'dialog', describedBy, hideClose, footerDivider = true }: Props) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Once, when the modal opens. (Re-running on parent renders would steal focus.)
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const target =
      panel?.querySelector<HTMLElement>('[data-autofocus]') ??
      panel?.querySelector<HTMLElement>(`.${styles.body} :is(${FOCUSABLE})`) ??
      panel?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, []);

  return (
    <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        className={cx(styles.panel, styles[size])}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
      >
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {!hideClose && <IconButton icon="close" label="Close" onClick={onClose} />}
        </div>
        <div className={styles.body}>{children}</div>
        {(footer || footerStart) && (
          <div className={cx(styles.footer, footerDivider && styles.divided)}>
            <div className={styles.footerStart}>{footerStart}</div>
            <div className={styles.footerEnd}>{footer}</div>
          </div>
        )}
      </div>
    </div>
  );
}
