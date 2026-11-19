import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

type ButtonProps = React.ComponentPropsWithoutRef<'button'>;

export function Button({ className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={twMerge(
        clsx(
          'inline-flex h-10 items-center justify-center gap-2 rounded border border-[#007AFF] bg-[#007AFF] px-4 text-sm font-bold tracking-normal text-white',
          'transition-colors duration-150 hover:border-[#0062CC] hover:bg-[#0062CC]',
          'disabled:pointer-events-none disabled:opacity-50',
          className
        )
      )}
      {...props}
    />
  );
}
