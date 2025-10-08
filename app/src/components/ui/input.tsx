import React from 'react';
import { useFormFieldIds } from '../../lib/a11y/formFieldIds';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', error, id, ...props }, ref) => {
    const inputId = id || props.name || `input-${Math.random().toString(36).slice(2)}`;
    const describedBy = error ? `${inputId}-error` : props['aria-describedby'];
    return (
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        className={`input-sage ${error ? 'input-sage-error' : ''} ${className}`.trim()}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export const InputDate = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  (props, ref) => <Input ref={ref} type="date" {...props} />
);
InputDate.displayName = 'InputDate';

export const InputTime = React.forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  (props, ref) => <Input ref={ref} type="time" {...props} />
);
InputTime.displayName = 'InputTime';

export interface FormFieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  input: React.ReactElement<InputProps>;
  helpText?: string;
  error?: string;
}

export function FormField({ label, input, helpText, error, className = '', ...rest }: FormFieldProps) {
  const { inputId, errorId, helpId, describedBy } = useFormFieldIds({
    id: input.props.id,
    name: input.props.name,
    hasHelp: !!helpText,
    hasError: !!error,
    describedBy: input.props['aria-describedby'],
  });

  const clonedInput = React.cloneElement<InputProps>(input, {
    id: inputId,
    'aria-describedby': describedBy,
    'aria-invalid': !!error || undefined,
    className: `${input.props.className ?? ''} ${error ? 'input-sage-error' : ''}`.trim(),
  });

  return (
    <div className={className} {...rest}>
      <label htmlFor={inputId} className="label-sage">
        {label}
      </label>
      <div className="mt-2">{clonedInput}</div>
      {helpText && !error ? (
        <div id={helpId} className="help-sage mt-1 text-sm">
          {helpText}
        </div>
      ) : null}
      {error ? (
        <div id={errorId} role="alert" aria-live="polite" className="mt-1 text-sm" style={{ color: 'var(--color-sage-red)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
}

export default Input;
