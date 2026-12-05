import type { ReactNode } from 'react';
import { Text } from './Text';

/** An error alert. The "Error:" prefix means the message isn't signalled by red alone (WCAG 1.4.1). */
export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <Text variant="body-sm" tone="danger" role="alert">
      <strong>Error:</strong> {children}
    </Text>
  );
}
