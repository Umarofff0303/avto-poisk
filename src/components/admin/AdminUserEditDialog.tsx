'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import type { AdminSeller } from './types';

export function AdminUserEditDialog({ user, onClose, onSaved }: { user: AdminSeller; onClose: () => void; onSaved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/admin/sellers', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name: form.get('name'),
          phone: form.get('phone'),
          region: form.get('region'),
          contractNumber: form.get('contractNumber'),
          telegramUsername: form.get('telegramUsername'),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Hisobni saqlab bo‘lmadi.');
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Hisobni saqlab bo‘lmadi.');
    } finally {
      setSaving(false);
    }
  }
  const field = 'min-h-11 w-full rounded-lg border border-[var(--border)] px-3 text-sm';
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="edit-user-title" className="w-full max-w-lg rounded-xl border border-[var(--border)] bg-white p-5">
      <h2 id="edit-user-title" className="text-lg font-semibold">Foydalanuvchini tahrirlash</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{user.email || user.phone || user.id}</p>
      <form onSubmit={event => void submit(event)} className="mt-5 grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">Ism<input name="name" defaultValue={user.name || ''} maxLength={100} className={field} /></label>
        <label className="grid gap-1.5 text-sm font-medium">Telefon<input name="phone" defaultValue={user.phone || ''} maxLength={30} className={field} /></label>
        <label className="grid gap-1.5 text-sm font-medium">Hudud<input name="region" defaultValue={user.region || ''} maxLength={100} className={field} /></label>
        {user.role === 'SELLER' && <>
          <label className="grid gap-1.5 text-sm font-medium">Shartnoma<input name="contractNumber" defaultValue={user.contractNumber || ''} maxLength={80} className={field} /></label>
          <label className="grid gap-1.5 text-sm font-medium">Telegram<input name="telegramUsername" defaultValue={user.telegramUsername || ''} maxLength={50} className={field} /></label>
        </>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
          <Button variant="secondary" onClick={onClose}>Bekor qilish</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</Button>
        </footer>
      </form>
    </section>
  </div>;
}
