import { cloneElement, type ReactElement } from 'react';

interface FieldProps {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  children: ReactElement;
}

export function Field({ label, id, error, hint, children }: FieldProps) {
  const ids = [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  const describedBy = ids.length > 0 ? ids.join(' ') : undefined;

  const control = cloneElement(children, {
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
  } as Record<string, unknown>);

  return (
    <div className={error ? 'field field--invalid' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && !error && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}
