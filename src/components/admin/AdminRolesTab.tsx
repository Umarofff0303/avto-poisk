'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Pencil, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AdminAccountForm } from './AdminAccountForm';
import type { AdminSeller } from './types';

export function AdminRolesTab({ users, reload }: { users: AdminSeller[]; reload: () => Promise<void> }) {
  const { data: session, update } = useSession();
  const [seller, setSeller] = useState(false);
  const [editing, setEditing] = useState<AdminSeller | null>(null);
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<AdminSeller | null>(null);
  const accounts = users.filter(user => user.role === (seller ? 'SELLER' : 'ADMIN'));
  const visible = accounts.filter(user => [user.name, user.email, user.phone, user.contractNumber]
    .some(value => value?.toLowerCase().includes(search.trim().toLowerCase())));
  async function saved() {
    toast.success(editing ? 'Hisob yangilandi.' : 'Hisob yaratildi.');
    setEditing(null);
    setSearch('');
    await reload();
    if (editing?.id === session?.user.id) await update();
  }
  function edit(user: AdminSeller) {
    setEditing(user);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#account-editor input')?.focus());
  }

  const removeAdmin = async () => {
    if (!pendingRemoval) return;
    setRemoving(true);

    try {
      const response = await fetch(`/api/admin/admins?id=${encodeURIComponent(pendingRemoval.id)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Rolni o‘zgartirib bo‘lmadi.');
      setPendingRemoval(null);
      await reload();
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Rolni o‘zgartirib bo‘lmadi.'); }
    finally { setRemoving(false); }
  };

  return <div className="grid items-start gap-6 xl:grid-cols-3">
    <section className="min-w-0 rounded-lg border border-[var(--border)] bg-white xl:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4">
        <div className="flex gap-1">
          {['Administratorlar', 'Sotuvchilar'].map((label, index) => <Button key={label} size="sm" aria-pressed={seller === Boolean(index)}
            variant={seller === Boolean(index) ? 'primary' : 'ghost'} onClick={() => {
              if (seller !== Boolean(index)) { setSeller(Boolean(index)); setEditing(null); setSearch(''); }
            }}>{label}</Button>)}
        </div>
        <Input type="search" className="sm:max-w-64" aria-label="Hisoblarni qidirish" placeholder="Ism, email yoki telefon…" value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <ul className="divide-y divide-[var(--divider)]">
        {visible.map(user => <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div className="min-w-0 break-words"><p className="font-semibold">{user.name || 'Ismsiz'} {user.id === session?.user.id && <span className="text-xs text-[var(--muted)]"> (Siz)</span>}</p>
            <p className="mt-1 text-[var(--muted)]">{user.email || user.phone || 'Email biriktirilmagan'}</p>
            <time className="text-xs text-[var(--muted)]">{new Date(user.createdAt).toLocaleDateString('en-GB')}</time>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => edit(user)}><Pencil size={15} />Tahrirlash</Button>
            {!seller && session?.user.id && user.id !== session.user.id && <Button variant="ghost" className="text-red-700" aria-label="Rolini olib tashlash" title="Rolini olib tashlash" onClick={() => setPendingRemoval(user)}><UserMinus size={17} /></Button>}
          </div>
        </li>)}
      </ul>
      {!visible.length && <p className="p-6 text-sm text-[var(--muted)]">Hisob topilmadi.</p>}
    </section>
    <AdminAccountForm key={editing?.id ?? String(seller)} account={editing} seller={seller} cancel={() => setEditing(null)} saved={saved} />
      <ConfirmDialog open={Boolean(pendingRemoval)} title="Admin rolini olib tashlaysizmi?"
        description={`${pendingRemoval?.email || pendingRemoval?.name || 'Administrator'} hisobi Xaridor roliga o‘tkaziladi.`}
        confirmLabel="Xaridor qilish" tone="danger" busy={removing}
        onCancel={() => setPendingRemoval(null)} onConfirm={() => void removeAdmin()} />
  </div>;
}
