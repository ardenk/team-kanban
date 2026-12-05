import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx } from './cx';
import styles from './Menu.module.css';

const MenuContext = createContext<{ close: () => void } | null>(null);

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  'aria-haspopup': 'menu';
  'aria-expanded': boolean;
  'aria-controls': string | undefined;
}

interface MenuProps {
  /** Render the button that opens the menu; spread the given props onto it. */
  trigger: (props: MenuTriggerProps) => ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  /** Accessible name for the menu itself (defaults to the trigger's name). */
  label?: string;
}

/** Anything the arrow keys should land on: menu items and the radio items inside them. */
const ITEMS = '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]), [role="menuitemcheckbox"]:not([disabled])';

/**
 * Popover menu (WAI-ARIA menu button pattern).
 * Keyboard: Enter/Space/ArrowDown on the button opens it onto the first item (ArrowUp: last);
 * arrows, Home/End and typing a letter move between items; Escape closes and returns focus to
 * the button; Tab closes. Choosing an item closes the menu and returns focus to the button first,
 * so a dialog opened by the item can hand focus back there when it closes.
 */
export function Menu({ trigger, children, align = 'end', label }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const startAt = useRef<'first' | 'last'>('first');
  const panelId = useId();

  const items = () => [...(panelRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];

  function show(at: 'first' | 'last') {
    startAt.current = at;
    setOpen(true);
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  // Move focus into the menu when it opens.
  useEffect(() => {
    if (!open) return;
    const list = items();
    (startAt.current === 'last' ? list[list.length - 1] : list[0])?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  function onTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show(e.key === 'ArrowUp' ? 'last' : 'first');
    }
  }

  function onPanelKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    switch (e.key) {
      case 'ArrowDown':
        next = list[(i + 1) % list.length];
        break;
      case 'ArrowUp':
        next = list[(i - 1 + list.length) % list.length];
        break;
      case 'Home':
        next = list[0];
        break;
      case 'End':
        next = list[list.length - 1];
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      case 'Tab':
        close(); // focus returns to the button; the browser then moves on from there
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const ch = e.key.toLowerCase();
          const ordered = [...list.slice(i + 1), ...list.slice(0, i + 1)];
          next = ordered.find((el) => el.textContent?.trim().toLowerCase().startsWith(ch));
        }
    }
    if (next) {
      e.preventDefault();
      next.focus();
    }
  }

  return (
    <MenuContext.Provider value={{ close: () => close() }}>
      <div className={styles.root} ref={rootRef}>
        {trigger({
          ref: buttonRef,
          onClick: () => (open ? close(false) : show('first')),
          onKeyDown: onTriggerKeyDown,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': open ? panelId : undefined,
        })}
        {open && (
          <div
            id={panelId}
            ref={panelRef}
            role="menu"
            aria-label={label ?? buttonRef.current?.getAttribute('aria-label') ?? buttonRef.current?.textContent ?? undefined}
            className={cx(styles.panel, styles[align])}
            onKeyDown={onPanelKeyDown}
          >
            {children}
          </div>
        )}
      </div>
    </MenuContext.Provider>
  );
}

interface MenuItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onSelect'> {
  onSelect: () => void;
}

/** A menu action. Closes the menu (focus back on its button), then runs onSelect. */
export function MenuItem({ onSelect, className, children, ...rest }: MenuItemProps) {
  const menu = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={cx(styles.item, className)}
      onClick={() => {
        menu?.close();
        onSelect();
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function MenuDivider() {
  return <div className={styles.divider} role="separator" />;
}

/** A labelled group inside a menu, e.g. a set of menuitemradio options. */
export function MenuSection({ label, children }: { label: string; children: ReactNode }) {
  const labelId = useId();
  return (
    <div className={styles.section} role="group" aria-labelledby={labelId}>
      <span id={labelId} className={styles.sectionLabel}>
        {label}
      </span>
      {children}
    </div>
  );
}
