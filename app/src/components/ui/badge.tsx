import React from 'react';
import { cx } from '@/lib/cx';

export type BadgeVariant = 'filled' | 'hollow';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'filled', className = '', ...props }: BadgeProps) {
  const cls = variant === 'filled' ? 'badge-sage badge-sage-filled' : 'badge-sage badge-sage-hollow';
  return <span className={cx(cls, 'px-2 py-1 text-xs', className)} {...props} />;
}

export default Badge;
