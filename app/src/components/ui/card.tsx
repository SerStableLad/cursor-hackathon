import React from 'react';

export function Card({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card-sage ${className}`} role="region" {...props} />;
}

export function CardHeader({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card-sage-header ${className}`} {...props} />;
}

export function CardBody({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card-sage-body ${className}`} {...props} />;
}

export function CardFooter({ className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card-sage-footer ${className}`} {...props} />;
}

export const CardCompound = Object.assign(Card, { Header: CardHeader, Body: CardBody, Footer: CardFooter });
export default CardCompound;
