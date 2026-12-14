'use client';

import { X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { AdminApplication } from './types';

interface ApproveDialogProps {
  application: AdminApplication | null;
  contractNumber: string;
  saving: boolean;
  onContractNumberChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminApplicationApproveDialog({ application, contractNumber, saving, onContractNumberChange, onClose, onSubmit }: ApproveDialogProps) {
  if (!application) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="approve-application-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-lg rounded-md border border-[var(--border)] bg-white p-6">
        <header className="flex items-center justify-between border-b border-[var(--border)] pb-4"><div><h2 id="approve-application-title" className="text-base font-semibold">Do‘kon arizasini tasdiqlash</h2><p className="mt-1 text-xs text-[var(--muted)]">Shartnoma raqamini tekshiring.</p></div><button type="button" aria-label="Yopish" onClick={onClose} className="rounded-md p-2 hover:bg-slate-100"><X aria-hidden="true" className="size-4" /></button></header>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 rounded-md bg-[var(--surface-muted)] p-4 text-sm"><dt className="text-[var(--muted)]">Do‘kon</dt><dd className="font-medium">{application.storeName}</dd><dt className="text-[var(--muted)]">Ariza beruvchi</dt><dd>{application.user.name || application.user.email || '—'}</dd><dt className="text-[var(--muted)]">Telefon</dt><dd>{application.phone}</dd><dt className="text-[var(--muted)]">Hudud</dt><dd>{application.region}</dd></dl>
          <label htmlFor="approval-contract-number" className="block text-sm font-medium">Shartnoma raqami</label>
          <input id="approval-contract-number" value={contractNumber} onChange={(event) => onContractNumberChange(event.target.value)} required className="min-h-10 w-full rounded-md border border-[var(--border)] px-3 text-sm" />
          <p className="text-xs leading-5 text-[var(--muted)]">Tasdiqlash sotuvchi rolini faollashtiradi.</p>
          <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4"><button type="button" onClick={onClose} className="min-h-10 rounded-md border border-[var(--border)] px-4 text-sm">Bekor qilish</button><button type="submit" disabled={saving} className="min-h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Saqlanmoqda…' : 'Tasdiqlash'}</button></footer>
        </form>
      </div>
    </div>
  );
}

interface RejectDialogProps {
  application: AdminApplication | null;
  reason: string;
  saving: boolean;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminApplicationRejectDialog({ application, reason, saving, onReasonChange, onClose, onSubmit }: RejectDialogProps) {
  if (!application) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="reject-application-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="w-full max-w-lg rounded-md border border-[var(--border)] bg-white p-6">
        <header className="flex items-center justify-between border-b border-[var(--border)] pb-4"><div><h2 id="reject-application-title" className="text-base font-semibold">Arizani rad etish</h2><p className="mt-1 text-xs text-[var(--muted)]">Sabab ariza egasiga ko‘rsatiladi.</p></div><button type="button" aria-label="Yopish" onClick={onClose} className="rounded-md p-2 hover:bg-slate-100"><X aria-hidden="true" className="size-4" /></button></header>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <p className="rounded-md bg-[var(--surface-muted)] p-3 text-sm font-medium">{application.storeName} · {application.phone}</p>
          <label htmlFor="application-rejection-reason" className="block text-sm font-medium">Rad etish sababi</label>
          <textarea id="application-rejection-reason" value={reason} onChange={(event) => onReasonChange(event.target.value)} rows={4} required className="w-full rounded-md border border-[var(--border)] p-3 text-sm" />
          <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4"><button type="button" onClick={onClose} className="min-h-10 rounded-md border border-[var(--border)] px-4 text-sm">Bekor qilish</button><button type="submit" disabled={saving} className="min-h-10 rounded-md bg-red-600 px-4 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Yuborilmoqda…' : 'Arizani rad etish'}</button></footer>
        </form>
      </div>
    </div>
  );
}
