import { createContext, useContext, useId, type ReactNode } from 'react';
import { cx } from './cx';
import styles from './Field.module.css';

interface FieldContextValue {
  id: string;
  describedBy?: string;
  invalid: boolean;
}
const FieldContext = createContext<FieldContextValue | null>(null);

/** Lets inputs pick up the id / aria wiring from the Field they're inside. */
export function useField() {
  return useContext(FieldContext);
}

interface Props {
  label: ReactNode;
  /** 'default' = 14px medium (e.g. Name); 'caps' = 12px uppercase muted (e.g. PRIORITY). Both from Figma. */
  labelStyle?: 'default' | 'caps';
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Field({ label, labelStyle = 'default', hint, error, className, children }: Props) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error) }}>
      <div className={cx(styles.field, className)}>
        <label htmlFor={id} className={cx(styles.label, labelStyle === 'caps' && styles.caps)}>
          {label}
        </label>
        {children}
        {hint && (
          <p id={hintId} className={styles.hint}>
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} className={styles.error}>
            <strong>Error:</strong> {error}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}
