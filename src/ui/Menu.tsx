import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import { cx } from './cx';
import styles from './Menu.module.css';

const MenuContext = createContext<{ close: () => void } | null>(null);

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  'aria-haspopup': true;
  'aria-expanded': boolean;
  'aria-controls': string;
}

interface MenuProps {
  /** Render the button that opens the menu; spread the given props onto it. */
  trigger: (props: MenuTriggerProps) => ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
}

/** Popover menu. Closes on outside click, Escape, or when a MenuItem is chosen. */
export function Menu({ trigger, children, align = 'end' }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <MenuContext.Provider value={{ close: () => setOpen(false) }}>
      <div className={styles.root} ref={rootRef}>
        {trigger({
          ref: buttonRef,
          onClick: () => setOpen((o) => !o),
          'aria-haspopup': true,
          'aria-expanded': open,
          'aria-controls': panelId,
        })}
        {open && (
          <div id={panelId} className={cx(styles.panel, styles[align])}>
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

/** A menu action. Closes the menu, then runs onSelect. */
export function MenuItem({ onSelect, className, children, ...rest }: MenuItemProps) {
  const menu = useContext(MenuContext);
  return (
    <button
      type="button"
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

export function MenuSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.section}>
      <span className={styles.sectionLabel}>{label}</span>
      {children}
    </div>
  );
}
