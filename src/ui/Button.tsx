import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';
import styles from './Button.module.css';

export type ButtonVariant =
  | 'primary' // main action (purple)
  | 'danger' // destructive confirm, e.g. "Delete"
  | 'secondary' // bordered
  | 'ghost' // text button with hover fill, e.g. Cancel
  | 'link' // muted text link, e.g. "+ Add card"
  | 'brand-link' // brand-colored link, e.g. "Forgot password?"
  | 'danger-link'; // destructive text link, e.g. "Delete card"

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: IconName;
  fullWidth?: boolean;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, fullWidth, loading, disabled, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(styles.button, styles[variant], styles[size], fullWidth && styles.fullWidth, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children}
    </button>
  );
});
