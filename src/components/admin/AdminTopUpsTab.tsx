'use client';

import React, { useState } from 'react';
import { CheckCircle2, Eye, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { PendingTopUp } from './types';

interface AdminTopUpsTabProps {
  pendingTopUps: PendingTopUp[];
  setPendingTopUps: React.Dispatch<React.SetStateAction<PendingTopUp[]>>;
}

/** Manual wallet top-up receipt verification queue. */
export function AdminTopUpsTab({ pendingTopUps, setPendingTopUps }: AdminTopUpsTabProps) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingTopUp | null>(null);

  const handleTopUpDecision = async (id: string, action: 'APPROVE' | 'REJECT', reason?: string) => {
    setActionLoadingId(id);
    try {
      const res = await fetch(`/api/admin/topup/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Amalni bajarib bo‘lmadi');
      }
      setPendingTopUps((prev) => prev.filter((item) => item.id !== id));
      toast.success(action === 'APPROVE' ? 'To‘lov tasdiqlandi va balans to‘ldirildi' : 'To‘lov so‘rovi rad etildi');
      setRejectTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-4 rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
      <div className="border-b border-slate-100 pb-3">
        <h2 className="text-base font-bold text-[var(--foreground)]">
          Kutilayotgan to‘lov cheklari navbati (<span className="font-mono tabular-nums">{pendingTopUps.length}</span> ta)
        </h2>
        <p className="text-xs text-[var(--muted)]">
          Chekni tekshiring va tasdiqlang. &quot;Tasdiqlash&quot; tugmasi sotuvchi balansiga mablag‘ni zudlik bilan qo‘shadi va unga Telegram orqali xabar yuboradi.
        </p>
      </div>

      {pendingTopUps.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[var(--muted)]">
                <th className="pb-3 font-semibold">Sana</th>
                <th className="pb-3 font-semibold">Sotuvchi</th>
                <th className="pb-3 font-semibold">Telefon</th>
                <th className="pb-3 font-semibold">Summa (UZS)</th>
                <th className="pb-3 font-semibold">To‘lov cheki</th>
                <th className="pb-3 text-right font-semibold">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingTopUps.map((item) => (
                <tr key={item.id} className="text-[var(--foreground)]">
                  <td className="py-3.5 font-mono tabular-nums">
                    {new Date(item.createdAt).toLocaleDateString('uz-UZ', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3.5 font-bold">{item.seller.name}</td>
                  <td className="py-3.5 font-mono tabular-nums">{item.seller.phone}</td>
                  <td className="py-3.5 font-mono font-extrabold tabular-nums text-emerald-700">
                    +{new Intl.NumberFormat('uz-UZ').format(item.amount)} so&apos;m
                  </td>
                  <td className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setPreviewImage(item.receiptImage)}
                      className="inline-flex items-center space-x-1 rounded bg-[var(--accent-soft)] px-2 py-1 font-semibold text-[var(--accent-hover)] hover:bg-blue-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Chekni ko‘rish</span>
                    </button>
                  </td>
                  <td className="py-3.5 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        type="button"
                        disabled={actionLoadingId === item.id}
                        onClick={() => void handleTopUpDecision(item.id, 'APPROVE')}
                        className="inline-flex items-center space-x-1 rounded bg-emerald-600 px-3 py-1.5 font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Tasdiqlash</span>
                      </button>

                      <button
                        type="button"
                        disabled={actionLoadingId === item.id}
                        onClick={() => setRejectTarget(item)}
                        className="inline-flex items-center space-x-1 rounded bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Rad etish</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-12 text-center text-xs text-[var(--muted)]">
          Kutilayotgan to‘lov so‘rovlari mavjud emas. Barcha to‘lovlar tasdiqlangan!
        </div>
      )}

      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="To‘lov cheki rasmi"
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-md border border-[var(--border)] bg-white p-2 shadow-lg"
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="Chekni yopish"
              className="absolute right-3 top-3 rounded bg-white/90 p-1.5 text-[var(--foreground)] shadow-sm hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewImage}
              alt="To'lov cheki skrinshoti"
              className="max-h-[85vh] w-auto rounded object-contain"
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="To‘lov chekini rad etish"
        description={
          rejectTarget
            ? `${rejectTarget.seller.name} (${new Intl.NumberFormat('uz-UZ').format(rejectTarget.amount)} so‘m)`
            : undefined
        }
        confirmLabel="Rad etish"
        tone="danger"
        withInput
        inputLabel="Rad etish sababi (ixtiyoriy)"
        inputPlaceholder="Masalan: Chek rasmi xira yoki summa mos emas..."
        busy={Boolean(rejectTarget && actionLoadingId === rejectTarget.id)}
        onCancel={() => setRejectTarget(null)}
        onConfirm={(reason) => {
          if (rejectTarget) void handleTopUpDecision(rejectTarget.id, 'REJECT', reason);
        }}
      />
    </div>
  );
}
