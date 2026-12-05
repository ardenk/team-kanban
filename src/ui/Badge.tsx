import type { ReactNode } from 'react';
import { cx } from './cx';
import styles from './Badge.module.css';

export type BadgeTone = 'neutral' | 'priority-high' | 'priority-medium' | 'priority-low';

interface Props {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

/** Small pill. 'neutral' is the Figma column-count pill; priority tones are for cards. */
export function Badge({ tone = 'neutral', children, className }: Props) {
  return <span className={cx(styles.badge, styles[tone], className)}>{children}</span>;
}
