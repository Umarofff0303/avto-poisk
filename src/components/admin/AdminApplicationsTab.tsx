'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Search,
  Send,
  Store,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminApplication } from './types';

interface AdminApplicationsTabProps {
  applications: AdminApplication[];
  sellersCount: number;
  onReload: () => Promise<void>;
}

/** Seller store registration applications moderation tab. */
export function AdminApplicationsTab({
  applications,
  sellersCount,
  onReload,
}: AdminApplicationsTabProps) {
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [search, setSearch] = useState('');
  const [approveModalApp, setApproveModalApp] = useState<AdminApplication | null>(null);
  const [approvalContractNumber, setApprovalContractNumber] = useState('');
  const [approveLoading, setApproveLoading] = useState(false);
  const [rejectModalApp, setRejectModalApp] = useState<AdminApplication | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const pendingCount = applications.filter((a) => a.status === 'PENDING').length;

  const filtered = applications.filter((app) => {
    const matchesFilter = filter === 'ALL' ? true : app.status === filter;
    if (!matchesFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      app.storeName.toLowerCase().includes(q) ||
      app.phone.toLowerCase().includes(q) ||
      (app.innOrTaxId && app.innOrTaxId.toLowerCase().includes(q)) ||
      (app.address && app.address.toLowerCase().includes(q)) ||
      (app.region && app.region.toLowerCase().includes(q)) ||
      (app.user?.name && app.user.name.toLowerCase().includes(q)) ||
      (app.user?.email && app.user.email.toLowerCase().includes(q)) ||
      (app.user?.telegramUsername && app.user.telegramUsername.toLowerCase().includes(q))
    );
  });

  const openApproveModal = (app: AdminApplication) => {
    setApproveModalApp(app);
    setApprovalContractNumber(`SH-2026/0${sellersCount + 1}`);
  };

  const openRejectModal = (app: AdminApplication) => {
    setRejectModalApp(app);
    setRejectionReasonText('Do‘kon ma’lumotlari yoki hujjatlar talablarga to‘liq javob bermadi.');
  };

  const handleApproveApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModalApp) return;
    setApproveLoading(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch(`/api/admin/applications/${approveModalApp.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'APPROVE',
          contractNumber: approvalContractNumber.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tasdiqlashda xatolik yuz berdi');
      const msg = data.message || 'Ariza tasdiqlandi va sotuvchi roliga o‘tkazildi!';
      setFeedbackSuccess(msg);
      toast.success(msg);
      setApproveModalApp(null);
      setApprovalContractNumber('');
      await onReload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Tasdiqlashda xatolik';
      setFeedbackError(msg);
      toast.error(msg);
    } finally {
      setApproveLoading(false);
    }
  };

  const handleRejectApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalApp) return;
    setRejectLoading(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch(`/api/admin/applications/${rejectModalApp.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REJECT',
          rejectionReason: rejectionReasonText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rad etishda xatolik yuz berdi');
      const msg = 'Ariza muvaffaqiyatli rad etildi';
      setFeedbackSuccess(msg);
      toast.success(msg);
      setRejectModalApp(null);
      setRejectionReasonText('');
      await onReload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Rad etishda xatolik';
      setFeedbackError(msg);
      toast.error(msg);
    } finally {
      setRejectLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
            <Building2 className="h-5 w-5 text-amber-500" />
            Do‘kon Ochish Arizalari & Leads (<span className="font-mono tabular-nums">{applications.length}</span> ta)
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Foydalanuvchilar platformada sotuvchi bo‘lish uchun topshirgan arizalari. Tekshirib, shartnoma raqamini biriktirib tasdiqlang yoki rad eting.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Do‘kon, telefon, STIR, manzil..."
            className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] py-2 pl-9 pr-4 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {feedbackSuccess && (
        <div className="flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackSuccess}</span>
        </div>
      )}

      {feedbackError && (
        <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedbackError}</span>
        </div>
      )}

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`rounded px-3 py-1.5 text-xs font-bold ${
            filter === 'ALL'
              ? 'bg-[#1D1D1F] text-white'
              : 'bg-slate-100 text-[var(--foreground)] hover:bg-slate-200'
          }`}
        >
          Barchasi (<span className="font-mono tabular-nums">{applications.length}</span>)
        </button>
        <button
          type="button"
          onClick={() => setFilter('PENDING')}
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            filter === 'PENDING'
              ? 'bg-amber-600 text-white'
              : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Kutilayotgan (<span className="font-mono tabular-nums">{pendingCount}</span>)</span>
        </button>
        <button
          type="button"
          onClick={() => setFilter('APPROVED')}
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            filter === 'APPROVED'
              ? 'bg-emerald-600 text-white'
              : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Tasdiqlangan (<span className="font-mono tabular-nums">{applications.filter((a) => a.status === 'APPROVED').length}</span>)</span>
        </button>
        <button
          type="button"
          onClick={() => setFilter('REJECTED')}
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            filter === 'REJECTED'
              ? 'bg-rose-600 text-white'
              : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
          }`}
        >
          <XCircle className="h-3.5 w-3.5" />
          <span>Rad etilgan (<span className="font-mono tabular-nums">{applications.filter((a) => a.status === 'REJECTED').length}</span>)</span>
        </button>
      </div>

      {/* Applications Table */}
      <div className="overflow-hidden rounded-md border border-[var(--border)] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F5F5F7] font-bold uppercase tracking-wider text-[var(--muted)]">
              <tr>
                <th className="px-6 py-4">Do‘kon / Ariza Beruvchi</th>
                <th className="px-6 py-4">STIR (INN) / JSHSHIR</th>
                <th className="px-6 py-4">Aloqa & Manzil</th>
                <th className="px-6 py-4">Telegram</th>
                <th className="px-6 py-4">Brendlar</th>
                <th className="px-6 py-4">Sana & Holat</th>
                <th className="px-6 py-4 text-right">Moderatsiya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1.5 font-extrabold text-[var(--foreground)]">
                      <Store className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      <span>{app.storeName}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <span className="font-semibold text-[var(--foreground)]">
                        {app.user.name || 'Nomsiz user'}
                      </span>
                      <span>•</span>
                      <span>{app.user.email || 'Email yo‘q'}</span>
                    </div>
                    {app.notes && (
                      <div className="mt-1.5 max-w-xs text-[11px] italic text-[var(--muted)]">
                        &quot;{app.notes}&quot;
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {app.innOrTaxId ? (
                      <span className="inline-block rounded bg-slate-100 px-2 py-1 font-mono text-[11px] font-bold tabular-nums text-[var(--foreground)]">
                        {app.innOrTaxId}
                      </span>
                    ) : (
                      <span className="text-[var(--muted)]">Kiritilmagan</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1 font-mono font-bold tabular-nums text-[var(--foreground)]">
                      <Phone className="h-3 w-3 text-[var(--muted)]" />
                      <span>{app.phone}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--muted)]">
                      <MapPin className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                      <span className="max-w-[200px] truncate" title={`${app.region}, ${app.address}`}>
                        {app.region}, {app.address}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {app.user.telegramUsername ? (
                      <div className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-hover)]">
                        <Send className="h-3 w-3" />
                        <span>@{app.user.telegramUsername}</span>
                      </div>
                    ) : app.user.telegramId ? (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-[var(--foreground)]">
                        ID: {app.user.telegramId}
                      </span>
                    ) : (
                      <span className="font-normal text-[var(--muted)]">Ulanmagan</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex max-w-[180px] flex-wrap gap-1">
                      {app.specializationBrands.map((b) => (
                        <span
                          key={b}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--foreground)]"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="mb-1 font-mono text-[11px] tabular-nums text-[var(--muted)]">
                      {new Date(app.createdAt).toLocaleDateString('uz-UZ', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                    {app.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <Clock className="h-3 w-3" />
                        <span>Kutilmoqda</span>
                      </span>
                    )}
                    {app.status === 'APPROVED' && (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Tasdiqlangan</span>
                      </span>
                    )}
                    {app.status === 'REJECTED' && (
                      <div>
                        <span className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          <XCircle className="h-3 w-3" />
                          <span>Rad etilgan</span>
                        </span>
                        {app.rejectionReason && (
                          <p className="mt-1 max-w-[150px] truncate text-[10px] text-rose-700" title={app.rejectionReason}>
                            {app.rejectionReason}
                          </p>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {app.status === 'PENDING' ? (
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          type="button"
                          onClick={() => openApproveModal(app)}
                          className="inline-flex items-center space-x-1 rounded bg-emerald-600 px-3 py-1.5 font-bold text-white shadow-sm hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Tasdiqlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openRejectModal(app)}
                          className="inline-flex items-center space-x-1 rounded bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Rad etish</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[var(--muted)]">
                        {app.status === 'APPROVED' ? 'Sotuvchi faol' : 'Ko‘rib chiqilgan'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-12 text-center text-xs text-[var(--muted)]">
            {applications.length === 0
              ? 'Hozircha yangi do‘kon ochish arizalari mavjud emas.'
              : 'Filtr bo‘yicha mos arizalar topilmadi.'}
          </div>
        )}
      </div>

      {/* Approve Application Modal */}
      {approveModalApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-lg rounded-md border border-[var(--border)] bg-white p-6 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Do‘kon arizasini tasdiqlash
              </h3>
              <button
                type="button"
                onClick={() => setApproveModalApp(null)}
                aria-label="Yopish"
                className="rounded p-1 text-[var(--muted)] hover:bg-slate-100"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleApproveApplication} className="mt-4 space-y-4 text-xs">
              <div className="space-y-2 rounded border border-slate-100 bg-[#F5F5F7] p-4">
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Do‘kon nomi:</span>
                  <span className="font-bold text-[var(--foreground)]">{approveModalApp.storeName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Ariza beruvchi:</span>
                  <span className="font-semibold text-[var(--foreground)]">
                    {approveModalApp.user.name || 'Nomsiz'} ({approveModalApp.user.email || 'Email yo‘q'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Telefon:</span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--foreground)]">{approveModalApp.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">STIR (INN) / JSHSHIR:</span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--foreground)]">
                    {approveModalApp.innOrTaxId || 'Kiritilmagan'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)]">Manzil:</span>
                  <span className="font-semibold text-[var(--foreground)]">
                    {approveModalApp.region}, {approveModalApp.address}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[var(--foreground)]">
                  Rasmiy shartnoma raqami *
                </label>
                <input
                  type="text"
                  value={approvalContractNumber}
                  onChange={(e) => setApprovalContractNumber(e.target.value)}
                  placeholder="Masalan: SH-2026/042"
                  className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] px-4 py-2.5 font-mono text-xs font-bold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
                  required
                />
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  Ushbu shartnoma raqami sotuvchi profiliga biriktiriladi va foydalanuvchi avtomatik ravishda <strong>SELLER</strong> roliga o‘tkaziladi.
                </p>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApproveModalApp(null)}
                  className="flex-1 rounded border border-[var(--border)] bg-[#F5F5F7] py-3 font-bold text-[var(--foreground)] hover:bg-slate-100"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={approveLoading}
                  className="flex-1 rounded bg-emerald-600 py-3 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {approveLoading ? 'Tasdiqlanmoqda...' : 'Tasdiqlash & Shartnoma berish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Application Modal */}
      {rejectModalApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-lg rounded-md border border-[var(--border)] bg-white p-6 shadow-md">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
                <XCircle className="h-5 w-5 text-rose-500" />
                Arizani rad etish
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalApp(null)}
                aria-label="Yopish"
                className="rounded p-1 text-[var(--muted)] hover:bg-slate-100"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRejectApplication} className="mt-4 space-y-4 text-xs">
              <div className="space-y-1.5 rounded border border-rose-100 bg-rose-50 p-4">
                <div className="font-bold text-[var(--foreground)]">
                  {rejectModalApp.storeName} ({rejectModalApp.phone})
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  Foydalanuvchi: {rejectModalApp.user.email || rejectModalApp.user.name}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-bold text-[var(--foreground)]">
                  Rad etish sababi *
                </label>
                <textarea
                  value={rejectionReasonText}
                  onChange={(e) => setRejectionReasonText(e.target.value)}
                  placeholder="Sababini yozing (masalan: Bozor manzilini aniqroq ko'rsating)..."
                  rows={3}
                  className="w-full rounded border border-[var(--border)] bg-[#F5F5F7] p-3 text-xs font-semibold text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
                  required
                />
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  Ushbu sabab foydalanuvchining sahifasida ko‘rinadi va u kamchiliklarni to‘g‘rilab qayta ariza topshira oladi.
                </p>
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalApp(null)}
                  className="flex-1 rounded border border-[var(--border)] bg-[#F5F5F7] py-3 font-bold text-[var(--foreground)] hover:bg-slate-100"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={rejectLoading}
                  className="flex-1 rounded bg-rose-600 py-3 font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {rejectLoading ? 'Rad etilmoqda...' : 'Rad etish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
