'use client';

import { useEffect, useId, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  withInput?: boolean;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputRequired?: boolean;
  onConfirm: (inputValue: string) => void | Promise<void>;
  onCancel: () => void;
}

/** Accessible confirmation modal replacing native window.confirm() and window.prompt(). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Tasdiqlash',
  cancelLabel = 'Bekor qilish',
  tone = 'primary',
  busy = false,
  withInput = false,
  inputLabel = 'Sabab',
  inputPlaceholder = 'Izoh kiriting...',
  inputRequired = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const inputId = useId();
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    if (!open) {
      setInputValue('');
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const canConfirm = !busy && (!withInput || !inputRequired || inputValue.trim().length > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!busy) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-md border border-[var(--border)] bg-white p-5 shadow-md"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded border ${
                tone === 'danger'
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-blue-200 bg-[var(--accent-soft)] text-[var(--accent)]'
              }`}
            >
              <AlertTriangle size={16} aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="text-sm font-bold text-[var(--foreground)]">
                {title}
              </h2>
              {description && (
                <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{description}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Yopish"
            className="rounded p-1 text-[var(--muted)] hover:bg-slate-100 hover:text-[var(--foreground)] disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {withInput && (
          <div className="mt-4">
            <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-[var(--foreground)]">
              {inputLabel}
            </label>
            <textarea
              id={inputId}
              rows={3}
              autoFocus
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={inputPlaceholder}
              className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] p-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === 'danger' ? 'danger' : 'primary'}
            size="sm"
            disabled={!canConfirm}
            onClick={() => void onConfirm(inputValue.trim())}
          >
            {busy ? 'Bajarilmoqda…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
