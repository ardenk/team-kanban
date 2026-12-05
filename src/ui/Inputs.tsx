import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { useField } from './Field';
import { cx } from './cx';
import styles from './Inputs.module.css';

/** Wire an input to its surrounding <Field> (id, aria-describedby, aria-invalid). */
function useFieldProps(id?: string) {
  const field = useField();
  return {
    id: id ?? field?.id,
    'aria-describedby': field?.describedBy,
    'aria-invalid': field?.invalid || undefined,
  };
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className, id, type = 'text', ...rest },
  ref,
) {
  return <input ref={ref} type={type} className={cx(styles.control, className)} {...useFieldProps(id)} {...rest} />;
});

export const DateInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(
  function DateInput({ className, id, ...rest }, ref) {
    return (
      <input ref={ref} type="date" className={cx(styles.control, styles.compact, className)} {...useFieldProps(id)} {...rest} />
    );
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className, id, rows = 3, ...rest },
  ref,
) {
  return <textarea ref={ref} rows={rows} className={cx(styles.control, styles.textarea, className)} {...useFieldProps(id)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, id, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cx(styles.control, styles.compact, styles.select, className)} {...useFieldProps(id)} {...rest}>
      {children}
    </select>
  );
});
