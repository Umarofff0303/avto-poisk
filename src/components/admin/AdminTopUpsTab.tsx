'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { PendingTopUp } from './types';
import { AdminTopUpsTable } from './AdminTopUpsTable';
import { AdminTopUpReceiptPreview } from './AdminTopUpReceiptPreview';

interface AdminTopUpsTabProps {
  pendingTopUps: PendingTopUp[];
  setPendingTopUps: React.Dispatch<React.SetStateAction<PendingTopUp[]>>;
  onReload: () => Promise<void>;
}

export function AdminTopUpsTab({ pendingTopUps, setPendingTopUps, onReload }: AdminTopUpsTabProps) {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingTopUp | null>(null);
  const [approveTarget, setApproveTarget] = useState<PendingTopUp | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => pendingTopUps.filter((item) => `${item.seller.name} ${item.seller.phone} ${item.amount}`.toLocaleLowerCase('uz').includes(search.trim().toLocaleLowerCase('uz'))), [pendingTopUps, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 25));
  const visible = filtered.slice((page - 1) * 25, page * 25);

  const decide = async (item: PendingTopUp, action: 'APPROVE' | 'REJECT', reason?: string) => {
    if (loadingId) return;
    setLoadingId(item.id);
    try {
      const response = await fetch(`/api/admin/topup/${item.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, reason }) });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'To‘lovni ko‘rib chiqib bo‘lmadi.');
      setPendingTopUps((items) => items.filter((row) => row.id !== item.id));
      setPage(1);
      setRejectTarget(null);
      setApproveTarget(null);
      toast.success(action === 'APPROVE' ? 'To‘lov tasdiqlandi va balans to‘ldirildi.' : 'To‘lov so‘rovi rad etildi.');
      await onReload();
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'To‘lovni ko‘rib chiqib bo‘lmadi.'); }
    finally { setLoadingId(null); }
  };

  return (
    <section className="space-y-4">
      <header className="border-b border-[var(--border)] pb-4"><h2 className="text-base font-semibold">Kutilayotgan to‘lovlar</h2><p className="mt-1 text-sm text-[var(--muted)]">Jami {pendingTopUps.length.toLocaleString('uz-UZ')} ta chek</p></header>
      <label className="relative block w-full sm:max-w-sm"><span className="sr-only">Sotuvchi, telefon yoki summa bo‘yicha qidirish</span><Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Sotuvchi, telefon yoki summa…" className="min-h-10 w-full rounded-md border border-[var(--border)] pl-9 pr-3 text-sm" /></label>
      {visible.length ? <AdminTopUpsTable items={visible} loadingId={loadingId} onViewReceipt={setPreviewImage} onApprove={setApproveTarget} onReject={setRejectTarget} />
        : <p className="border-y border-[var(--border)] py-12 text-center text-sm text-[var(--muted)]">{pendingTopUps.length ? 'Qidiruvga mos to‘lov topilmadi.' : 'Kutilayotgan to‘lov so‘rovlari yo‘q.'}</p>}
      {pendingTopUps.length > 0 && <div className="flex items-center justify-between text-sm text-[var(--muted)]"><span>{filtered.length ? `${(page - 1) * 25 + 1}–${Math.min(page * 25, filtered.length)} / ${filtered.length}` : '0 ta to‘lov'}</span><div className="flex gap-2"><button type="button" aria-label="Oldingi sahifa" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button><button type="button" aria-label="Keyingi sahifa" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button></div></div>}
      <AdminTopUpReceiptPreview image={previewImage} onClose={() => setPreviewImage(null)} />
      <ConfirmDialog open={Boolean(approveTarget)} title="To‘lovni tasdiqlash" description={approveTarget ? `Balans: ${approveTarget.seller.walletBalance.toLocaleString('uz-UZ')} → ${(approveTarget.seller.walletBalance + approveTarget.amount).toLocaleString('uz-UZ')} so‘m` : undefined} busy={Boolean(loadingId)} onCancel={() => setApproveTarget(null)} onConfirm={() => { if (approveTarget) void decide(approveTarget, 'APPROVE'); }} />
      <ConfirmDialog open={Boolean(rejectTarget)} title="To‘lov chekini rad etish" description={rejectTarget ? `${rejectTarget.seller.name} · ${new Intl.NumberFormat('uz-UZ').format(rejectTarget.amount)} so‘m` : undefined} confirmLabel="Rad etish" tone="danger" withInput inputLabel="Rad etish sababi" inputPlaceholder="Sababini kiriting" busy={Boolean(rejectTarget && loadingId === rejectTarget.id)} onCancel={() => setRejectTarget(null)} onConfirm={(reason) => { if (rejectTarget) void decide(rejectTarget, 'REJECT', reason); }} />
    </section>
  );
}
