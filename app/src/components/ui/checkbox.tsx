import React from 'react';
import { cx } from '@/lib/cx';

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  indeterminate?: boolean;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className = '', label, indeterminate = false, id, ...props }, ref) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    React.useEffect(() => {
      if (inputRef.current) inputRef.current.indeterminate = indeterminate;
    }, [indeterminate]);

    const inputId = id || props.name || `chk-${Math.random().toString(36).slice(2)}`;
    const box = (
      <input
        type="checkbox"
        id={inputId}
        ref={inputRef}
        className={cx('checkbox-sage', { 'checkbox-sage-indeterminate': indeterminate }, className)}
        {...props}
      />
    );
    return label ? (
      <label htmlFor={inputId} style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
        {box}
        <span>{label}</span>
      </label>
    ) : (
      box
    );
  }
);
Checkbox.displayName = 'Checkbox';

export default Checkbox;
