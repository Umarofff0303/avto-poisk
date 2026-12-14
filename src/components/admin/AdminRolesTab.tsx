'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldCheck, UserMinus, UserPlus } from 'lucide-react';
import type { AdminAccount } from './types';

export function AdminRolesTab() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/admins', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Administratorlarni yuklab bo‘lmadi.');
      setAdmins(Array.isArray(result.admins) ? result.admins : []);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Administratorlarni yuklab bo‘lmadi.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const visibleAdmins = useMemo(() => admins.filter((admin) => `${admin.name || ''} ${admin.email || ''}`.toLowerCase().includes(search.trim().toLowerCase())), [admins, search]);

  const createAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const response = await fetch('/api/admin/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), name: name.trim(), password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Administrator qo‘shilmadi.');
      setEmail(''); setName(''); setPassword(''); await load();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Administrator qo‘shishda xatolik.'); }
    finally { setSaving(false); }
  };

  const removeAdmin = async (admin: AdminAccount) => {
    if (!window.confirm(`${admin.email || admin.name || 'Administrator'} hisobini xaridor roliga o‘tkazasizmi?`)) return;
    try {
      const response = await fetch(`/api/admin/admins?id=${encodeURIComponent(admin.id)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Rolni o‘zgartirib bo‘lmadi.');
      await load();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Rolni o‘zgartirib bo‘lmadi.'); }
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3"><div><h2 className="text-base font-semibold">Administratorlar</h2><p className="mt-1 text-sm text-[var(--muted)]">{admins.length} ta administrator hisobi</p></div><label className="sr-only" htmlFor="admin-role-search">Administratorlarni qidirish</label><input id="admin-role-search" name="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ism yoki elektron pochta…" className="min-h-10 w-full max-w-xs rounded-md border border-[var(--border)] px-3 text-sm" /></div>
        {error && <p role="alert" className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p role="status" className="py-8 text-sm text-[var(--muted)]">Hisoblar yuklanmoqda…</p> : visibleAdmins.length ? <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="text-xs text-[var(--muted)]"><tr><th scope="col" className="py-3">Administrator</th><th scope="col" className="py-3">Qo‘shilgan sana</th><th scope="col" className="py-3 text-right">Amal</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{visibleAdmins.map((admin) => <tr key={admin.id}><td className="py-3"><p className="font-medium">{admin.name || 'Ism kiritilmagan'}</p><p className="mt-1 text-xs text-[var(--muted)]">{admin.email || 'Elektron pochta kiritilmagan'}</p></td><td className="py-3 text-sm text-[var(--muted)]">{new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium' }).format(new Date(admin.createdAt))}</td><td className="py-3 text-right"><button type="button" onClick={() => void removeAdmin(admin)} className="inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm text-red-700 hover:bg-red-50"><UserMinus aria-hidden="true" className="size-4" />Rolini olib tashlash</button></td></tr>)}</tbody></table></div> : <p className="py-8 text-sm text-[var(--muted)]">Administrator hisoblari topilmadi.</p>}
      </section>

      <aside className="h-fit rounded-md bg-[var(--surface-muted)] p-5">
        <div className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-4 text-[var(--accent)]" /><h2 className="text-base font-semibold">Rollar va ruxsatlar</h2></div>
        <p className="mt-3 text-sm leading-5 text-[var(--muted)]">Tizimda Xaridor, Sotuvchi va Admin rollari mavjud. Ruxsatlar rollar bo‘yicha serverda tekshiriladi; alohida ruxsatlar ro‘yxati boshqarilmaydi.</p>
        <form onSubmit={createAdmin} className="mt-6 space-y-4 border-t border-[var(--border)] pt-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><UserPlus aria-hidden="true" className="size-4" />Administrator qo‘shish</h3>
          <label className="block text-sm font-medium">Ism<input name="name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] bg-white px-3" /></label>
          <label className="block text-sm font-medium">Elektron pochta<input name="email" type="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] bg-white px-3" /></label>
          <label className="block text-sm font-medium">Boshlang‘ich parol<input name="password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] bg-white px-3" /></label>
          <button type="submit" disabled={saving} className="min-h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50">{saving ? 'Saqlanmoqda…' : 'Administrator qo‘shish'}</button>
        </form>
      </aside>
    </div>
  );
}
