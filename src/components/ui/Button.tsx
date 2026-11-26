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
    'border-rose-600 bg-rose-600 font-bold text-white hover:border-rose-700 hover:bg-rose-700',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
};

/** Shared button primitive aligned with AvtoPoisk daylight catalog tokens. */
export function Button({
  className,
  type = 'button',
  variant = 'primary',
  size = 'md',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={twMerge(
        clsx(
          'inline-flex items-center justify-center gap-2 rounded border tracking-normal transition-colors',
          'disabled:pointer-events-none disabled:opacity-50',
          SIZE_CLASSES[size],
          VARIANT_CLASSES[variant],
          className
        )
      )}
      {...props}
    />
  );
}
