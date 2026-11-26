'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminSeller } from './types';

interface AdminSellersTabProps {
  sellers: AdminSeller[];
  pendingApplicationsCount: number;
  onOpenApplications: () => void;
  onReload: () => Promise<void>;
}

/** Seller contract registry and role management tab. */
export function AdminSellersTab({
  sellers,
  pendingApplicationsCount,
  onOpenApplications,
  onReload,
}: AdminSellersTabProps) {
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SELLER' | 'BUYER'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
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

  const handleToggleRole = async (userId: string, currentRole: 'BUYER' | 'SELLER' | 'ADMIN') => {
    const nextRole = currentRole === 'SELLER' ? 'BUYER' : 'SELLER';
    setActionLoadingId(userId);
    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Rolni yangilab bo‘lmadi');
      }
      toast.success(`Rol ${nextRole} ga o‘zgartirildi`);
      await onReload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setActionLoadingId(null);
    }
  };

  const inputClass =
    'w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-2.5 font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none';

  return (
    <div className="space-y-6">
      {pendingApplicationsCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 p-5 text-xs font-semibold text-amber-900 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded bg-amber-100 p-2.5 text-amber-700">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-950">
                Yangi do‘kon ochish uchun <span className="font-mono tabular-nums">{pendingApplicationsCount}</span> ta ko‘rib chiqilmagan ariza mavjud!
              </p>
              <p className="mt-0.5 text-[11px] text-amber-800">
                Foydalanuvchilar shartlar bilan tanishib ariza topshirgan. Shartnoma raqami biriktirib tasdiqlang yoki rad eting.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenApplications}
            className="shrink-0 rounded bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
          >
            Arizalarni ko‘rish (<span className="font-mono tabular-nums">{pendingApplicationsCount}</span>)
          </button>
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
            <Users className="h-5 w-5 text-[var(--accent)]" />
            Sotuvchilar & Shartnomalar Boshqaruvi
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Sotuvchilar rasmiy shartnoma asosida ro‘yxatdan o‘tkaziladi. Xaridorlar (Buyer) esa tizimga erkin kiradi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center space-x-2 rounded bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
        >
          <Plus className="h-4 w-4" />
          <span>Yangi Sotuvchi Qo‘shish (Shartnoma)</span>
        </button>
      </div>

      {success && (
        <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRoleFilter('ALL')}
          className={`rounded px-3 py-1.5 text-xs font-bold ${
            roleFilter === 'ALL'
              ? 'bg-[#1D1D1F] text-white'
              : 'bg-slate-100 text-[var(--foreground)] hover:bg-slate-200'
          }`}
        >
          Barchasi (<span className="font-mono tabular-nums">{sellers.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('SELLER')}
          className={`rounded px-3 py-1.5 text-xs font-bold ${
            roleFilter === 'SELLER'
              ? 'bg-[var(--accent)] text-white'
              : 'bg-slate-100 text-[var(--foreground)] hover:bg-slate-200'
          }`}
        >
          Faqat Sotuvchilar (<span className="font-mono tabular-nums">{sellers.filter((s) => s.role === 'SELLER').length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setRoleFilter('BUYER')}
          className={`rounded px-3 py-1.5 text-xs font-bold ${
            roleFilter === 'BUYER'
              ? 'bg-[var(--accent)] text-white'
              : 'bg-slate-100 text-[var(--foreground)] hover:bg-slate-200'
          }`}
        >
          Xaridorlar (<span className="font-mono tabular-nums">{sellers.filter((s) => s.role === 'BUYER').length}</span>)
        </button>
      </div>

      {/* Sellers List Table */}
      <div className="overflow-hidden rounded-md border border-[var(--border)] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F5F5F7] font-bold uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="px-6 py-4">Sotuvchi / Do‘kon</th>
                <th className="px-6 py-4">Shartnoma #</th>
                <th className="px-6 py-4">Aloqa & Shahar</th>
                <th className="px-6 py-4">Telegram Holati</th>
                <th className="px-6 py-4">Ixtisoslashuv</th>
                <th className="px-6 py-4">E&apos;lonlar</th>
                <th className="px-6 py-4">Balans</th>
                <th className="px-6 py-4">Rol / Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sellers
                .filter((s) => (roleFilter === 'ALL' ? true : s.role === roleFilter))
                .map((seller) => (
                  <tr key={seller.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[var(--foreground)]">
                        {seller.name || 'Nomsiz'}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">{seller.email || seller.phone || '—'}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-amber-700">
                      {seller.contractNumber || <span className="font-sans font-normal text-[var(--muted)]">Mavjud emas</span>}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-mono font-semibold tabular-nums text-[var(--foreground)]">{seller.phone || '—'}</div>
                      <div className="text-[11px] text-[var(--muted)]">{seller.region || 'Toshkent'}</div>
                    </td>
                    <td className="px-6 py-4">
                      {seller.telegramId ? (
                        <div className="inline-flex items-center gap-1.5 rounded bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>@{seller.telegramUsername || seller.telegramId}</span>
                        </div>
                      ) : seller.telegramUsername ? (
                        <div className="inline-flex items-center gap-1.5 rounded bg-amber-50 px-2.5 py-1 font-semibold text-amber-800" title="Bot yoki Mini App ochishi bilanoq avtomatik ulanadi">
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>@{seller.telegramUsername} (Kutilmoqda)</span>
                        </div>
                      ) : (
                        <span className="font-normal text-[var(--muted)]">Ulanmagan</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex max-w-[200px] flex-wrap gap-1">
                        {seller.specializationBrands && seller.specializationBrands.length > 0 ? (
                          seller.specializationBrands.map((b) => (
                            <span key={b} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--foreground)]">
                              {b}
                            </span>
                          ))
                        ) : (
                          <span className="text-[var(--muted)]">Barchasi</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold tabular-nums">
                      {seller._count?.listings || 0} ta e&apos;lon
                    </td>
                    <td className="px-6 py-4 font-mono font-bold tabular-nums text-[var(--accent)]">
                      {seller.walletBalance.toLocaleString()} UZS
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            seller.role === 'SELLER'
                              ? 'border border-blue-200 bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                              : seller.role === 'ADMIN'
                              ? 'border border-amber-300 bg-amber-50 text-amber-800'
                              : 'bg-slate-100 text-[var(--foreground)]'
                          }`}
                        >
                          {seller.role}
                        </span>

                        {seller.role !== 'ADMIN' && (
                          <button
                            type="button"
                            disabled={actionLoadingId === seller.id}
                            onClick={() => void handleToggleRole(seller.id, seller.role)}
                            className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                              seller.role === 'SELLER'
                                ? 'bg-slate-100 text-[var(--foreground)] hover:bg-slate-200'
                                : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                            }`}
                          >
                            {actionLoadingId === seller.id
                              ? '...'
                              : seller.role === 'SELLER'
                              ? 'Xaridor qilish'
                              : 'Sotuvchi qilish'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {sellers.length === 0 && (
          <div className="py-12 text-center text-xs text-[var(--muted)]">
            Ro‘yxatda sotuvchilar mavjud emas. Yangi sotuvchi qo‘shish tugmasi orqali shartnoma bilan qo‘shing.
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
    </div>
  );
}
