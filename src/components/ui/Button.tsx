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
          'inline-flex h-10 items-center justify-center gap-2 rounded border border-[#EA580C] bg-[#EA580C] px-4 text-sm font-semibold tracking-normal text-white',
          'transition-colors duration-150 hover:border-[#C2410C] hover:bg-[#C2410C]',
          'disabled:pointer-events-none disabled:opacity-50',
          className
        )
      )}
      {...props}
    />
  );
}
