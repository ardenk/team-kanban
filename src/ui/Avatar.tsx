import { cx } from './cx';
import styles from './Avatar.module.css';

interface Props {
  /** Name or email; the first letter is shown. */
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Avatar({ name, size = 'sm', className }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={cx(styles.avatar, styles[size], className)} aria-hidden="true">
      {initial}
    </span>
  );
}
