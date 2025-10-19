import React from 'react';
import { cx } from '@/lib/cx';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helpText?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = '', label, helpText, error, id, children, ...props }, ref) => {
    const selectId = id || props.name || `select-${Math.random().toString(36).slice(2)}`;
    const helpId = `${selectId}-help`;
    const errorId = `${selectId}-error`;
    const describedBy = error ? errorId : helpText ? helpId : undefined;
    const selectEl = (
      <select
        ref={ref}
        id={selectId}
        className={cx('input-sage', { 'input-sage-error': !!error }, className)}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        {...props}
      >
        {children}
      </select>
    );
    return label ? (
      <div>
        <label htmlFor={selectId} className="label-sage">
          {label}
        </label>
        <div className="mt-2">{selectEl}</div>
        {helpText && !error ? (
          <div id={helpId} className="help-sage mt-1 text-sm">
            {helpText}
          </div>
        ) : null}
        {error ? (
          <div id={errorId} className="mt-1 text-sm text-sage-error">
            {error}
          </div>
        ) : null}
      </div>
    ) : (
      selectEl
    );
  }
);
Select.displayName = 'Select';

export default Select;
