'use client';

import React, { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { AdminApplication, AdminSeller } from './types';

interface AdminSellersTabProps {
  sellers: AdminSeller[];
  applications?: AdminApplication[];
  pendingApplicationsCount: number;
  onOpenApplications: () => void;
  onReload: () => Promise<void>;
}

const ROLE_LABELS: Record<AdminSeller['role'], string> = {
  BUYER: 'Xaridor',
  SELLER: 'Sotuvchi',
  ADMIN: 'Admin',
};

const ROLE_BADGE_CLASSES: Record<AdminSeller['role'], string> = {
  BUYER: 'border border-slate-200 bg-slate-100 text-[var(--foreground)]',
  SELLER: 'border border-blue-200 bg-[var(--accent-soft)] text-[var(--accent-hover)]',
  ADMIN: 'border border-amber-300 bg-amber-50 text-amber-800',
};

/** Unified users, seller contracts, and role assignment management tab. */
export function AdminSellersTab({
  sellers,
  applications = [],
  pendingApplicationsCount,
  onOpenApplications,
  onReload,
}: AdminSellersTabProps) {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SELLER' | 'BUYER' | 'ADMIN'>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [confirmRoleChange, setConfirmRoleChange] = useState<{
    user: AdminSeller;
    nextRole: AdminSeller['role'];
  } | null>(null);
  const [newSeller, setNewSeller] = useState({
    name: '',
    phone: '+998',
    contractNumber: 'SH-2026/01',
    telegramUsername: '',
    region: 'Toshkent shahar',
    specializationBrands: 'Chevrolet, Daewoo',
    walletBalance: 0,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const pendingAppByUserId = useMemo(() => {
    const map = new Map<string, AdminApplication>();
    for (const app of applications) {
      if (app.status === 'PENDING' && !map.has(app.userId)) {
        map.set(app.userId, app);
      }
    }
    return map;
  }, [applications]);

  const roleCounts = useMemo(() => {
    let sellerCount = 0;
    let buyerCount = 0;
    let adminCount = 0;
    for (const u of sellers) {
      if (u.role === 'SELLER') sellerCount += 1;
      else if (u.role === 'ADMIN') adminCount += 1;
      else buyerCount += 1;
    }
    return { sellerCount, buyerCount, adminCount };
  }, [sellers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sellers.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (user.name && user.name.toLowerCase().includes(q)) ||
        (user.email && user.email.toLowerCase().includes(q)) ||
        (user.phone && user.phone.toLowerCase().includes(q)) ||
        (user.contractNumber && user.contractNumber.toLowerCase().includes(q)) ||
        (user.telegramUsername && user.telegramUsername.toLowerCase().includes(q)) ||
        (user.region && user.region.toLowerCase().includes(q))
      );
    });
  }, [sellers, roleFilter, search]);

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const brandsArray = newSeller.specializationBrands
        .split(',')
        .map((b) => b.trim())
        .filter(Boolean);

      const res = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newSeller,
          specializationBrands: brandsArray,
          walletBalance: Number(newSeller.walletBalance) || 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sotuvchi yaratishda xatolik yuz berdi');

      const msg = data.message || 'Sotuvchi muvaffaqiyatli saqlandi';
      setSuccess(msg);
      toast.success(msg);
      setModalOpen(false);
      setNewSeller({
        name: '',
        phone: '+998',
        contractNumber: `SH-2026/0${sellers.length + 2}`,
        telegramUsername: '',
        region: 'Toshkent shahar',
        specializationBrands: 'Chevrolet, Daewoo',
        walletBalance: 0,
      });
      await onReload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sotuvchi yaratishda xatolik';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const applyRoleChange = async (userId: string, nextRole: AdminSeller['role']) => {
    setActionLoadingId(userId);
    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Rolni yangilab bo‘lmadi');
      }
      toast.success(`Rol «${ROLE_LABELS[nextRole]}» ga o‘zgartirildi`);
      setConfirmRoleChange(null);
      await onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setActionLoadingId(null);
    }
  };

  const requestRoleChange = (user: AdminSeller, nextRole: AdminSeller['role']) => {
    if (user.role === nextRole) return;
    if (nextRole === 'ADMIN' || user.role === 'ADMIN') {
      setConfirmRoleChange({ user, nextRole });
      return;
    }
    void applyRoleChange(user.id, nextRole);
  };

  const inputClass =
    'w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-3.5 py-2 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none';

  return (
    <div className="space-y-4">
      {pendingApplicationsCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded bg-amber-100 p-2 text-amber-700">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">
                Sotuvchilikka <span className="font-mono tabular-nums">{pendingApplicationsCount}</span> ta yangi ariza topshirilgan
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                Quyidagi jadvaldan foydalanuvchini darhol «Sotuvchi» roliga o‘tkazishingiz yoki arizalar bo‘limida shartnoma biriktirishingiz mumkin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenApplications}
            className="shrink-0 rounded bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            Arizalarni ko‘rish (<span className="font-mono tabular-nums">{pendingApplicationsCount}</span>)
          </button>
        </div>
      )}

      {/* Search & Filters & Add Seller */}
      <div className="flex flex-col gap-3 rounded-md border border-[var(--border)] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ALL', 'Barchasi', sellers.length],
                ['SELLER', 'Sotuvchilar', roleCounts.sellerCount],
                ['BUYER', 'Xaridorlar', roleCounts.buyerCount],
                ['ADMIN', 'Adminlar', roleCounts.adminCount],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`inline-flex h-9 items-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors ${
                  roleFilter === key
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[#F5F5F7] text-[var(--foreground)] hover:bg-slate-200/70'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    roleFilter === key ? 'bg-white/20 text-white' : 'bg-white text-[var(--muted)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ism, email, telefon, shartnoma…"
                className="h-9 w-full rounded border border-[var(--border)] bg-[#F5F5F7] pl-8 pr-3 text-xs font-medium text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded bg-[var(--accent)] px-3.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Yangi sotuvchi</span>
            </button>
          </div>
        </div>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Full-Width Users & Roles Table */}
      <div className="overflow-hidden rounded-md border border-[var(--border)] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[#F5F5F7] text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3">Foydalanuvchi / Do‘kon</th>
                <th className="px-4 py-3">Shartnoma</th>
                <th className="px-4 py-3">Aloqa & Hudud</th>
                <th className="px-4 py-3">Telegram</th>
                <th className="px-4 py-3">E&apos;lon / Balans</th>
                <th className="px-4 py-3 text-right">Rol boshqaruvi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((seller) => {
                const pendingApp = pendingAppByUserId.get(seller.id);
                const isSelf = Boolean(currentUserId && seller.id === currentUserId);
                return (
                  <tr key={seller.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-[var(--foreground)]">
                        <span>{seller.name || 'Nomsiz'}</span>
                        {pendingApp && (
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Ariza: {pendingApp.storeName}
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                            Siz
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--muted)]">
                        {seller.email || seller.phone || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-amber-700">
                      {seller.contractNumber || <span className="font-sans font-normal text-[var(--muted)]">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold tabular-nums text-[var(--foreground)]">
                        {seller.phone || '—'}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">{seller.region || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      {seller.telegramId ? (
                        <div className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>@{seller.telegramUsername || seller.telegramId}</span>
                        </div>
                      ) : seller.telegramUsername ? (
                        <div
                          className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                          title="Bot yoki Mini App ochishi bilanoq avtomatik ulanadi"
                        >
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          <span>@{seller.telegramUsername}</span>
                        </div>
                      ) : (
                        <span className="text-[var(--muted)]">Ulanmagan</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold tabular-nums text-[var(--foreground)]">
                        {seller._count?.listings || 0} ta e&apos;lon
                      </div>
                      <div className="font-mono text-[11px] font-bold tabular-nums text-[var(--accent)]">
                        {seller.walletBalance.toLocaleString('uz-UZ')} UZS
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE_CLASSES[seller.role]}`}>
                          {ROLE_LABELS[seller.role]}
                        </span>

                        {pendingApp && seller.role !== 'SELLER' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === seller.id}
                            onClick={() => requestRoleChange(seller, 'SELLER')}
                            className="rounded bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                          >
                            Sotuvchi qilish
                          </button>
                        )}

                        <select
                          aria-label={`${seller.name || seller.email || 'Foydalanuvchi'} roli`}
                          disabled={actionLoadingId === seller.id || isSelf}
                          value={seller.role}
                          onChange={(e) =>
                            requestRoleChange(seller, e.target.value as AdminSeller['role'])
                          }
                          className="h-8 rounded border border-[var(--border)] bg-[#F5F5F7] px-2 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="BUYER">Xaridor</option>
                          <option value="SELLER">Sotuvchi</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-xs text-[var(--muted)]">
            <Users className="h-6 w-6 text-slate-300" />
            <p>
              {sellers.length === 0
                ? 'Hozircha foydalanuvchilar mavjud emas.'
                : 'Qidiruv yoki filtr bo‘yicha mos foydalanuvchi topilmadi.'}
            </p>
          </div>
        )}
      </div>

      {/* Create Seller Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-lg rounded-md border border-[var(--border)] bg-white p-6 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
                <FileText className="h-5 w-5 text-[var(--accent)]" />
                Yangi Sotuvchi Qo‘shish (Shartnoma)
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Yopish"
                className="rounded p-1 text-[var(--muted)] hover:bg-slate-100"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSeller} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold text-[var(--foreground)]">
                  Do‘kon / Sotuvchi nomi *
                </label>
                <input
                  type="text"
                  value={newSeller.name}
                  onChange={(e) => setNewSeller({ ...newSeller, name: e.target.value })}
                  placeholder="Masalan: GM Original Ehtiyot Qismlari"
                  className={inputClass}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-[var(--foreground)]">
                    Shartnoma raqami *
                  </label>
                  <input
                    type="text"
                    value={newSeller.contractNumber}
                    onChange={(e) => setNewSeller({ ...newSeller, contractNumber: e.target.value })}
                    placeholder="Masalan: SH-2026/042"
                    className={`${inputClass} font-mono`}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[var(--foreground)]">
                    Telefon raqami *
                  </label>
                  <input
                    type="text"
                    value={newSeller.phone}
                    onChange={(e) => setNewSeller({ ...newSeller, phone: e.target.value })}
                    placeholder="+998901234567"
                    className={`${inputClass} font-mono tabular-nums`}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-[var(--foreground)]">
                    Telegram @username
                  </label>
                  <input
                    type="text"
                    value={newSeller.telegramUsername}
                    onChange={(e) => setNewSeller({ ...newSeller, telegramUsername: e.target.value })}
                    placeholder="Masalan: avto_dilshod"
                    className={inputClass}
                  />
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    Sotuvchi botni ochishi bilanoq akkaunti avtomatik ulanadi
                  </p>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-[var(--foreground)]">
                    Hudud / Bozor
                  </label>
                  <input
                    type="text"
                    value={newSeller.region}
                    onChange={(e) => setNewSeller({ ...newSeller, region: e.target.value })}
                    placeholder="Toshkent shahar, Sergeli bozori"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[var(--foreground)]">
                  Ixtisoslashgan avto brendlari (vergul bilan ajrating)
                </label>
                <input
                  type="text"
                  value={newSeller.specializationBrands}
                  onChange={(e) => setNewSeller({ ...newSeller, specializationBrands: e.target.value })}
                  placeholder="Chevrolet, Daewoo, Hyundai, Kia, BYD"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-[var(--foreground)]">
                  Boshlang‘ich hamyon balansi (UZS)
                </label>
                <input
                  type="number"
                  value={newSeller.walletBalance}
                  onChange={(e) => setNewSeller({ ...newSeller, walletBalance: Number(e.target.value) || 0 })}
                  placeholder="0"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 rounded border border-[var(--border)] bg-[#F5F5F7] py-3 font-bold text-[var(--foreground)] hover:bg-slate-100"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded bg-[var(--accent)] py-3 font-bold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {saving ? 'Saqlanmoqda...' : 'Sotuvchi qilib saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmRoleChange)}
        title="Foydalanuvchi rolini o‘zgartirish"
        description={
          confirmRoleChange
            ? `${confirmRoleChange.user.name || confirmRoleChange.user.email || 'Foydalanuvchi'} rolini «${ROLE_LABELS[confirmRoleChange.nextRole]}» ga o‘zgartirasizmi?`
            : undefined
        }
        confirmLabel="Ha, o‘zgartirish"
        tone={confirmRoleChange?.nextRole === 'ADMIN' ? 'primary' : 'danger'}
        busy={Boolean(confirmRoleChange && actionLoadingId === confirmRoleChange.user.id)}
        onCancel={() => setConfirmRoleChange(null)}
        onConfirm={() => {
          if (confirmRoleChange) {
            void applyRoleChange(confirmRoleChange.user.id, confirmRoleChange.nextRole);
          }
        }}
      />
    </div>
  );
}
