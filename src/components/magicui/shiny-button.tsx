import React from 'react';
import { clsx } from 'clsx';

/** Magic UI-style shine using CSS so the button remains usable without Motion. */
export function ShinyButton({ className, children, type = 'button', ...props }: React.ComponentPropsWithoutRef<'button'>) {
  return (
    <button type={type} className={clsx('shiny-button', className)} {...props}>
      <span className="relative z-10 inline-flex w-full items-center justify-center gap-2">{children}</span>
    </button>
  );
}
