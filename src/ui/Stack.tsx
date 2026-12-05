import type { ElementType, FormHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import styles from './Stack.module.css';

type Gap = 1 | 2 | 3 | 4 | 5 | 6;

interface Props extends Omit<FormHTMLAttributes<HTMLElement>, 'className'> {
  as?: ElementType;
  /** Spacing token: 1=4px … 6=32px. */
  gap?: Gap;
  className?: string;
  children: ReactNode;
}

/** Vertical layout with token spacing. Use as="form" for forms. */
export function Stack({ as: Tag = 'div', gap = 4, className, children, ...rest }: Props) {
  return (
    <Tag className={cx(styles.stack, styles[`gap${gap}`], className)} {...rest}>
      {children}
    </Tag>
  );
}
