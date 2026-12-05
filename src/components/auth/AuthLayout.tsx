import type { ReactNode } from 'react';
import { Logo, Text } from '../../ui';
import ThemePicker from '../ThemePicker';
import styles from './AuthLayout.module.css';

interface Props {
  subtitle: string;
  children?: ReactNode;
  /** Wrap children in the white card (default). Set false for plain status text. */
  card?: boolean;
}

/** Figma "Log-in Form" page: brand header above a centered card. */
export default function AuthLayout({ subtitle, children, card = true }: Props) {
  return (
    <div className={styles.page}>
      <div className={styles.corner}>
        <ThemePicker />
      </div>
      <div className={styles.brand}>
        <Logo size="lg" />
        <Text as="h1" variant="display">
          FlowBoard
        </Text>
        <Text variant="body-sm" tone="muted">
          {subtitle}
        </Text>
      </div>
      {children && (card ? <div className={styles.card}>{children}</div> : children)}
    </div>
  );
}
