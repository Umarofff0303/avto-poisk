'use client';

import type { FormEvent, SetStateAction } from 'react';
import type { ReactNode } from 'react';
import type { AdminSellerDraft } from './useAdminSellerActions';

interface AdminSellerCreateDialogProps {
  draft: AdminSellerDraft;
  setDraft: (update: SetStateAction<AdminSellerDraft>) => void;
  saving: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AdminSellerCreateDialog({ draft, setDraft, saving, onClose, onSubmit }: AdminSellerCreateDialogProps) {
  const update = <K extends keyof AdminSellerDraft>(key: K, value: AdminSellerDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const inputClass = 'min-h-10 w-full rounded-md border border-[var(--border)] px-3 text-sm';
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="new-seller-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md border border-[var(--border)] bg-white p-6">
        <header className="border-b border-[var(--border)] pb-4"><h2 id="new-seller-title" className="text-base font-semibold">Yangi sotuvchi</h2><p className="mt-1 text-xs text-[var(--muted)]">Do‘kon va aloqa ma’lumotlarini kiriting.</p></header>
        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <Field label="Do‘kon yoki sotuvchi nomi"><input required value={draft.name} onChange={(event) => update('name', event.target.value)} className={inputClass} /></Field>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Shartnoma raqami"><input required value={draft.contractNumber} onChange={(event) => update('contractNumber', event.target.value)} className={inputClass} /></Field><Field label="Telefon"><input required value={draft.phone} onChange={(event) => update('phone', event.target.value)} className={inputClass} /></Field></div>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Telegram nomi"><input value={draft.telegramUsername} onChange={(event) => update('telegramUsername', event.target.value)} placeholder="@foydalanuvchi" className={inputClass} /></Field><Field label="Hudud"><input value={draft.region} onChange={(event) => update('region', event.target.value)} className={inputClass} /></Field></div>
          <Field label="Ixtisoslashgan brendlar"><input value={draft.specializationBrands} onChange={(event) => update('specializationBrands', event.target.value)} placeholder="Chevrolet, Daewoo" className={inputClass} /></Field>
          <Field label="Boshlang‘ich balans (so‘m)"><input type="number" min="0" value={draft.walletBalance} onChange={(event) => update('walletBalance', Number(event.target.value))} className={inputClass} /></Field>
          <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4"><button type="button" onClick={onClose} className="min-h-10 rounded-md border border-[var(--border)] px-4 text-sm">Bekor qilish</button><button type="submit" disabled={saving} className="min-h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Saqlanmoqda…' : 'Sotuvchini saqlash'}</button></footer>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-sm font-medium">{label}{children}</label>;
}
