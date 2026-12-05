import { Icon } from './Icon';
import { cx } from './cx';
import styles from './Logo.module.css';

interface Props {
  size?: 'sm' | 'lg';
  className?: string;
}

/** Brand tile from Figma: 32px (navbar) or 48px (sign-in). */
export function Logo({ size = 'sm', className }: Props) {
  return (
    <span className={cx(styles.logo, styles[size], className)} aria-hidden="true">
      <Icon name={size === 'lg' ? 'logo' : 'logo-sm'} />
    </span>
  );
}
