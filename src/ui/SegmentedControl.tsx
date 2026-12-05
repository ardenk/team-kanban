import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './SegmentedControl.module.css';

export interface SegmentOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Optional tooltip. */
  title?: string;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  'aria-label': string;
  /** Stretch segments to fill the width (login tabs). */
  fullWidth?: boolean;
  size?: 'md' | 'sm';
  /** Set when rendered inside a <Menu>: segments become menuitemradio items the menu's arrow keys can reach. */
  inMenu?: boolean;
}

/** Figma "Toggle": a track with one raised, selected segment. Used for login tabs and the theme switch. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth,
  size = 'md',
  inMenu,
  'aria-label': ariaLabel,
}: Props<T>) {
  return (
    <div className={cx(styles.track, fullWidth && styles.fullWidth, styles[size])} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={styles.segment}
          {...(inMenu
            ? { role: 'menuitemradio', 'aria-checked': o.value === value, tabIndex: -1 }
            : { 'aria-pressed': o.value === value })}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
