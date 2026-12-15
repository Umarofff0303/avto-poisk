import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ComponentPropsWithoutRef<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border-[var(--accent)] bg-[var(--accent)] font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]',
  secondary:
    'border-[var(--border)] bg-white font-semibold text-[var(--foreground)] hover:border-[var(--border-hover)] hover:bg-slate-50',
  ghost:
    'border-transparent bg-transparent font-semibold text-[var(--muted)] hover:bg-slate-100 hover:text-[var(--foreground)]',
  danger:
    'border-[#B42318] bg-[#B42318] font-bold text-white hover:border-[#991B1B] hover:bg-[#991B1B]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 text-sm',
  md: 'min-h-11 px-4 text-sm',
};

/** Shared button primitive aligned with AvtoPoisk daylight catalog tokens. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  className,
  type = 'button',
  variant = 'primary',
  size = 'md',
  ...props
}, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={twMerge(
        clsx(
          'inline-flex items-center justify-center gap-2 rounded-lg border tracking-normal transition-colors',
          'disabled:pointer-events-none disabled:opacity-50',
          SIZE_CLASSES[size],
          VARIANT_CLASSES[variant],
          className
        )
      )}
      {...props}
    />
  );
});
