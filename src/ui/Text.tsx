import type { AriaRole, ElementType, ReactNode } from 'react';
import { cx } from './cx';
import styles from './Text.module.css';

export type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'body-sm' | 'caption';

interface Props {
  as?: ElementType;
  variant?: TextVariant;
  tone?: 'default' | 'muted' | 'danger' | 'success';
  weight?: 'regular' | 'medium' | 'semibold';
  className?: string;
  id?: string;
  role?: AriaRole;
  children: ReactNode;
}

/** Typography from the Figma type scale. */
export function Text({ as: Tag = 'p', variant = 'body', tone = 'default', weight, className, id, role, children }: Props) {
  return (
    <Tag id={id} role={role} className={cx(styles[variant], styles[tone], weight && styles[weight], className)}>
      {children}
    </Tag>
  );
}
