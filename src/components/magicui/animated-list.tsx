import React from 'react';
import { clsx } from 'clsx';

/** Reveal each actual result without changing order or delaying interaction. */
export function AnimatedList({ className, children, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  return (
    <div className={clsx('animated-list', className)} {...props}>
      {React.Children.map(children, (child, index) => (
        <div className="animated-list-item" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>{child}</div>
      ))}
    </div>
  );
}
