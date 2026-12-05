import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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

/** Fields we prefer to land on when the dialog opens. */
const INITIAL_FOCUS = 'input:not([disabled]):not([readonly]), select, textarea, button:not([disabled])';
/** Everything Tab can reach, for the focus trap. */
const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// While any modal is open the app root is inert (unreachable by keyboard, pointer and screen readers)
// and the page can't scroll. Counted, so a modal swapping for another never leaves either stuck.
let openModals = 0;
let savedOverflow = '';

function lockPage() {
  if (openModals++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.getElementById('root')?.setAttribute('inert', '');
  }
}

function unlockPage() {
  if (--openModals === 0) {
    document.body.style.overflow = savedOverflow;
    document.getElementById('root')?.removeAttribute('inert');
  }
}

/**
 * The one modal shell. Rendered in a portal on <body>, so the app behind it can be made inert.
 * Tab stays inside the dialog; Escape and backdrop clicks close it; focus moves in on open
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
    if (!panel) return;

    lockPage();
    const target =
      panel.querySelector<HTMLElement>('[data-autofocus]') ??
      panel.querySelector<HTMLElement>(`.${styles.body} :is(${INITIAL_FOCUS})`) ??
      panel.querySelector<HTMLElement>(INITIAL_FOCUS) ??
      panel;
    target.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...panel.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active) || active === panel) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      unlockPage(); // before restoring focus: an inert element can't take it
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, []);

  return createPortal(
    <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        className={cx(styles.panel, styles[size])}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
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
    </div>,
    document.body,
  );
}
