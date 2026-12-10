import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
  htmlFor: string;
  required?: boolean;
  children: ReactNode;
}

export function Field({ label, error, hint, htmlFor, required, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  id: string;
}

export const TextInput = forwardRef<HTMLInputElement, InputProps>(function TextInput({ label, error, hint, id, required, className = "", ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id} required={required}>
      <input ref={ref} id={id} aria-invalid={!!error} className={`input ${error ? "input-error" : ""} ${className}`} {...rest} />
    </Field>
  );
});

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
  id: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea({ label, error, hint, id, required, className = "", ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id} required={required}>
      <textarea ref={ref} id={id} rows={3} aria-invalid={!!error} className={`input ${error ? "input-error" : ""} ${className}`} {...rest} />
    </Field>
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  id: string;
}

export const SelectInput = forwardRef<HTMLSelectElement, SelectProps>(function SelectInput({ label, error, hint, id, required, className = "", children, ...rest }, ref) {
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id} required={required}>
      <select ref={ref} id={id} aria-invalid={!!error} className={`input ${error ? "input-error" : ""} ${className}`} {...rest}>
        {children}
      </select>
    </Field>
  );
});
