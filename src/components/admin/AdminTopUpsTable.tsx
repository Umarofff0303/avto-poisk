'use client';

import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import type { PendingTopUp } from './types';

interface AdminTopUpsTableProps {
  items: PendingTopUp[];
  loadingId: string | null;
  onViewReceipt: (image: string) => void;
  onApprove: (item: PendingTopUp) => void;
  onReject: (item: PendingTopUp) => void;
}

export function AdminTopUpsTable({ items, loadingId, onViewReceipt, onApprove, onReject }: AdminTopUpsTableProps) {
  return (
    <div className="overflow-x-auto border-y border-[var(--border)]">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-[var(--surface-muted)] text-xs font-semibold text-[var(--muted)]"><tr><th className="px-3 py-3">Sana</th><th className="px-3 py-3">Sotuvchi</th><th className="px-3 py-3">Telefon</th><th className="px-3 py-3">Summa</th><th className="px-3 py-3">Chek</th><th className="px-3 py-3 text-right">Amallar</th></tr></thead>
        <tbody className="divide-y divide-[var(--border)]">
          {items.map((item) => <tr key={item.id} className="hover:bg-slate-50">
            <td className="px-3 py-4 text-xs text-[var(--muted)]">{new Date(item.createdAt).toLocaleDateString('uz-UZ')}</td>
            <td className="px-3 py-4 font-medium">{item.seller.name}</td><td className="px-3 py-4">{item.seller.phone}</td>
            <td className="px-3 py-4 font-medium tabular-nums">{new Intl.NumberFormat('uz-UZ').format(item.amount)} so‘m</td>
            <td className="px-3 py-4"><button type="button" onClick={() => onViewReceipt(item.receiptImage)} className="inline-flex min-h-9 items-center gap-2 rounded-md border border-[var(--border)] px-3 text-sm hover:bg-slate-50"><Eye aria-hidden="true" className="size-4" />Ko‘rish</button></td>
            <td className="px-3 py-4 text-right"><div className="inline-flex gap-2"><button type="button" disabled={loadingId === item.id} onClick={() => onApprove(item)} className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white disabled:opacity-50"><CheckCircle2 aria-hidden="true" className="size-4" />Tasdiqlash</button><button type="button" disabled={loadingId === item.id} onClick={() => onReject(item)} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-[var(--border)] px-3 text-xs font-medium hover:bg-slate-50 disabled:opacity-50"><XCircle aria-hidden="true" className="size-4" />Rad etish</button></div></td>
          </tr>)}
        </tbody>
      </table>
    </div>
  );
}
