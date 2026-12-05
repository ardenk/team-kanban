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
}

/** Figma "Toggle": a track with one raised, selected segment. Used for login tabs and the theme switch. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth,
  size = 'md',
  'aria-label': ariaLabel,
}: Props<T>) {
  return (
    <div className={cx(styles.track, fullWidth && styles.fullWidth, styles[size])} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={styles.segment}
          aria-pressed={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
