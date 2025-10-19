import React from 'react';
import { cx } from '@/lib/cx';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'text-sm px-3 py-1.5',
  md: 'text-sm px-4 py-2',
  lg: 'text-lg px-5 py-3',
};

const VARIANT_BASE: Record<ButtonVariant, string> = {
  primary:
    'btn-sage btn-sage-primary',
  secondary:
    'btn-sage btn-sage-secondary',
  ghost:
    'btn-sage btn-sage-ghost',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', disabled, className = '', ...rest }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cx(VARIANT_BASE[variant], SIZES[size], className)}
        {...rest}
      />
    );
  }
);

Button.displayName = 'Button';

export default Button;
