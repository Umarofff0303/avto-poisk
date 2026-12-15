'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface AdminRecordsTableProps {
  items: Array<Record<string, unknown>>;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  listings?: boolean;
  onListingUpdated?: () => void;
}

const labels: Record<string, string> = {
  title: 'E’lon', oemNumber: 'OEM raqami', category: 'Toifa', condition: 'Holati', priceUzs: 'Narx (so‘m)', priceUsd: 'Narx (dollar)', status: 'Holati', delivery: 'Yetkazish', seller: 'Sotuvchi', compatibleCars: 'Mos avtomobillar',
  buyer: 'Xaridor', buyerPhone: 'Telefon', partName: 'Detal', car: 'Avtomobil', year: 'Yil', region: 'Hudud', offers: 'Takliflar',
  user: 'Hisob egasi', amountUzs: 'Summa (so‘m)', type: 'Amal turi', balanceAfterUzs: 'Amaldan keyingi balans', referenceId: 'Bog‘liq yozuv', description: 'Izoh', createdAt: 'Sana',
};

function format(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') return new Intl.NumberFormat('uz-UZ').format(value);
  if (typeof value === 'boolean') return value ? 'Ha' : 'Yo‘q';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  const terms: Record<string, string> = { ACTIVE: 'Faol', DRAFT: 'Qoralama', SOLD: 'Sotilgan', REJECTED: 'Rad etilgan', INACTIVE: 'Nofaol', OPEN: 'Ochiq', CLOSED: 'Yopilgan', FULFILLED: 'Topilgan', EXPIRED: 'Muddati tugagan', COMPLETED: 'Bajarilgan', PENDING: 'Kutilmoqda', TOP_UP: 'Hisobni to‘ldirish', LISTING_FEE: 'E’lon to‘lovi', REFUND: 'Qaytarim', ADMIN_ADJUSTMENT: 'Admin o‘zgartirishi', NEW: 'Yangi', USED: 'Ishlatilgan', ORIGINAL: 'Asl', ANALOG: 'Muqobil' };
  if (typeof value === 'string' && terms[value]) return terms[value];
  return String(value);
}

export function AdminRecordsTable({ items, page, pageCount, onPageChange, listings = false, onListingUpdated }: AdminRecordsTableProps) {
  const [sort, setSort] = useState<{ key: string; descending: boolean } | null>(null);
  const [updatingId, setUpdatingId] = useState('');
  const [actionError, setActionError] = useState('');
  const columns = items[0] ? Object.keys(items[0]).filter((key) => key !== 'id') : [];
  const sortedItems = useMemo(() => {
    if (!sort) return items;
    return [...items].sort((left, right) => {
      const a = left[sort.key]; const b = right[sort.key];
      const result = typeof a === 'number' && typeof b === 'number'
        ? a - b
        : String(a ?? '').localeCompare(String(b ?? ''), 'uz', { numeric: true, sensitivity: 'base' });
      return result * (sort.descending ? -1 : 1);
    });
  }, [items, sort]);
  return <>
    {items.length ? <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-[var(--surface-muted)] text-xs font-medium text-[var(--muted)]"><tr>{columns.map((column) => <th scope="col" key={column} className="whitespace-nowrap px-4 py-3"><button type="button" onClick={() => setSort((current) => ({ key: column, descending: current?.key === column ? !current.descending : false }))} className="text-left hover:text-[var(--foreground)]">{labels[column] || column}{sort?.key === column ? (sort.descending ? ' ↓' : ' ↑') : ''}</button></th>)}{listings && <th scope="col" className="px-4 py-3 text-right">Boshqaruv</th>}</tr></thead>
        <tbody className="divide-y divide-[var(--border)]">{sortedItems.map((item, index) => <tr key={String(item.id || index)} className="align-top hover:bg-slate-50">{columns.map((column) => <td key={column} className={`max-w-80 px-4 py-3 ${/price|amount|balance/i.test(column) ? 'whitespace-nowrap tabular-nums' : 'break-words'}`}>{format(item[column])}</td>)}{listings && <td className="px-4 py-2 text-right"><select aria-label={`${String(item.title)} holati`} disabled={updatingId === item.id} value={String(item.status)} onChange={async event => { const status = event.target.value; setUpdatingId(String(item.id)); setActionError(''); try { const response = await fetch('/api/admin/listings', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ listingId: item.id, status }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Holat saqlanmadi.'); onListingUpdated?.(); } catch (failure) { setActionError(failure instanceof Error ? failure.message : 'Holat saqlanmadi.'); } finally { setUpdatingId(''); } }} className="min-h-10 rounded-lg border border-[var(--border)] bg-white px-2 text-xs"><option value="ACTIVE">Faol</option><option value="DRAFT">Qoralama</option><option value="SOLD">Sotilgan</option><option value="REJECTED">Rad etilgan</option><option value="INACTIVE">Nofaol</option></select></td>}</tr>)}</tbody>
      </table>
    </div> : <p className="px-5 py-12 text-center text-sm text-[var(--muted)]">Mos yozuv topilmadi.</p>}
    {actionError && <p role="alert" className="px-4 py-2 text-sm text-red-700">{actionError}</p>}
    <footer className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-sm text-[var(--muted)]">
      <span>{page} / {pageCount}-sahifa</span>
      <div className="flex gap-2">
        <button type="button" aria-label="Oldingi sahifa" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] hover:bg-slate-50 disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button>
        <button type="button" aria-label="Keyingi sahifa" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] hover:bg-slate-50 disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button>
      </div>
    </footer>
  </>;
}
