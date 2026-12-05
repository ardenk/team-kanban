import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';
import styles from './EmptyState.module.css';

interface Props {
  icon?: IconName;
  children: ReactNode;
  className?: string;
}

/** Figma empty column: dashed box with an icon and a hint. */
export function EmptyState({ icon = 'upload', children, className }: Props) {
  return (
    <div className={cx(styles.empty, className)}>
      <Icon name={icon} />
      <p className={styles.text}>{children}</p>
    </div>
  );
}
