import React from 'react';
import { clsx } from 'clsx';

/** Responsive layout adapted from Magic UI's Bento Grid for interactive content. */
export function BentoGrid({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  return <div className={clsx('grid w-full grid-cols-1 gap-4 lg:grid-cols-12', className)} {...props} />;
}
