'use client';

import React, { useState } from 'react';
import { RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { AdminAccount } from './types';

interface AdminAdminsTabProps {
  adminList: AdminAccount[];
  onReloadAdmins: () => Promise<void>;
}

/** Administrator accounts creation and removal tab. */
export function AdminAdminsTab({ adminList, onReloadAdmins }: AdminAdminsTabProps) {
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminMsg, setAdminMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSaving(true);
    setAdminMsg(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newAdminEmail,
          name: newAdminName,
          password: newAdminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin saqlashda xatolik.');
      const msg = 'Yangi admin muvaffaqiyatli saqlandi!';
      setAdminMsg({ type: 'success', text: msg });
      toast.success(msg);
      setNewAdminEmail('');
      setNewAdminName('');
      setNewAdminPassword('');
      await onReloadAdmins();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Xatolik yuz berdi.';
      setAdminMsg({ type: 'error', text: msg });
      toast.error(msg);
    } finally {
      setAdminSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/admins?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'O‘chirishda xatolik.');
      const msg = 'Admin muvaffaqiyatli o‘chirildi.';
      setAdminMsg({ type: 'success', text: msg });
      toast.success(msg);
      setDeleteTarget(null);
      await onReloadAdmins();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'O‘chirishda xatolik.';
      setAdminMsg({ type: 'error', text: msg });
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--border)] bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-[var(--foreground)]">Administratorlar boshqaruvi</h2>
          <p className="text-xs text-[var(--muted)]">
            Tizimga kirish huquqiga ega bo‘lgan administratorlar ro‘yxati va yangi admin qo‘shish
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onReloadAdmins()}
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--foreground)] hover:bg-slate-50"
        >
          <RefreshCw size={14} /> Yangilash
        </button>
      </div>

      {/* Create admin form */}
      <div className="rounded-md border border-[var(--border)] bg-white p-5 shadow-sm">
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
          <UserPlus size={18} className="text-[var(--accent)]" /> Yangi administrator qo‘shish
        </h3>
        {adminMsg && (
          <div
            className={`mb-4 rounded p-3 text-xs font-semibold ${
              adminMsg.type === 'success'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {adminMsg.text}
          </div>
        )}
        <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Admin ismi</label>
            <input
              type="text"
              required
              placeholder="Masalan: Sardor Aliyev"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              className="h-10 w-full rounded border border-[var(--border)] px-3 text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email (Login)</label>
            <input
              type="email"
              required
              placeholder="admin@avtopoisk.uz"
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              className="h-10 w-full rounded border border-[var(--border)] px-3 text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Parol (kamida 8 belgi)</label>
            <input
              type="password"
              required
              minLength={8}
              placeholder="••••••••"
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              className="h-10 w-full rounded border border-[var(--border)] px-3 text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div className="flex justify-end sm:col-span-3">
            <button
              type="submit"
              disabled={adminSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded bg-[var(--accent)] px-5 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {adminSaving ? 'Saqlanmoqda...' : 'Adminni saqlash'}
            </button>
          </div>
        </form>
      </div>

      {/* Existing admins list */}
      <div className="rounded-md border border-[var(--border)] bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-sm font-bold text-[var(--foreground)]">
          Mavjud administratorlar (<span className="font-mono tabular-nums">{adminList.length}</span>)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[#F5F5F7] text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Ism</th>
                <th className="px-4 py-3 font-semibold">Email (Login)</th>
                <th className="px-4 py-3 font-semibold">Yaratilgan sana</th>
                <th className="px-4 py-3 text-right font-semibold">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminList.map((adm) => (
                <tr key={adm.id} className="hover:bg-slate-50/70">
                  <td className="flex items-center gap-2 px-4 py-3 font-medium text-[var(--foreground)]">
                    <span className="grid h-7 w-7 place-items-center rounded bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-hover)]">
                      {adm.name ? adm.name[0].toUpperCase() : 'A'}
                    </span>
                    {adm.name || 'Nomsiz Admin'}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">{adm.email}</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[var(--muted)]">
                    {new Date(adm.createdAt).toLocaleDateString('uz-UZ')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(adm)}
                      className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={13} /> O‘chirish
                    </button>
                  </td>
                </tr>
              ))}
              {adminList.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[var(--muted)]">
                    Hozircha adminlar ro‘yxati yuklanmadi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Administratorni o‘chirish"
        description={
          deleteTarget
            ? `${deleteTarget.email || deleteTarget.name || 'Ushbu'} admin huquqini olib tashlaysizmi? Foydalanuvchi oddiy xaridor roliga o‘tkaziladi.`
            : undefined
        }
        confirmLabel="Ha, o‘chirish"
        tone="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
