import React from 'react';
import { cx } from '@/lib/cx';

export function Card({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('card-sage', className)} role="region" {...props} />;
}

export function CardHeader({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('card-sage-header', className)} {...props} />;
}

export function CardBody({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('card-sage-body', className)} {...props} />;
}

export function CardFooter({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('card-sage-footer', className)} {...props} />;
}

export const CardCompound = Object.assign(Card, { Header: CardHeader, Body: CardBody, Footer: CardFooter });
export default CardCompound;
