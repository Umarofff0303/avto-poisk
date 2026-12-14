'use client';

import { useEffect, useId, useRef, useState } from 'react';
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
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) {
      setInputValue('');
      return;
    }
    const previous = document.activeElement;
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      if (previous instanceof HTMLElement && previous !== document.body && previous !== document.documentElement) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  const canConfirm = !busy && (!withInput || !inputRequired || inputValue.trim().length > 0);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
      onClick={event => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      className="marketplace-dialog"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full bg-white"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded border ${
                tone === 'danger'
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-border bg-[var(--accent-soft)] text-[var(--accent)]'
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
            className="grid size-11 shrink-0 place-items-center rounded text-[var(--muted)] hover:bg-slate-100 hover:text-[var(--foreground)] disabled:opacity-50"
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
              className="w-full rounded border border-[var(--border)] bg-[#F5F6F8] p-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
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
    </dialog>
  );
}
