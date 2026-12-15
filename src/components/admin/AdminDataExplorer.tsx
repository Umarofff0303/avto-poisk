'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { AdminRecordTable } from './types';
import { AdminRecordsTable } from './AdminRecordsTable';
import { AdminListingCreateDialog } from './AdminListingCreateDialog';
import { Button } from '@/components/ui/Button';

interface AdminDataExplorerProps { initialTable: AdminRecordTable }
interface RecordsResponse { page: number; pageCount: number; total: number; items: Array<Record<string, unknown>> }
const TITLES: Record<AdminRecordTable, string> = {
  listings: 'E’lonlar', requests: 'Detal so‘rovlari', walletTransactions: 'Tranzaksiyalar',
};

export function AdminDataExplorer({ initialTable }: AdminDataExplorerProps) {
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [status, setStatus] = useState('');
  const [submittedStatus, setSubmittedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError('');
      const params = new URLSearchParams({ table: initialTable, page: String(page), pageSize: '25' });
      if (submittedSearch) params.set('q', submittedSearch);
      if (submittedStatus) params.set('status', submittedStatus);
      try {
        const response = await fetch(`/api/admin/data?${params}`, { signal: controller.signal, cache: 'no-store' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Ma’lumotlarni yuklab bo‘lmadi.');
        if (controller.signal.aborted) return;
        const data = result as RecordsResponse;
        setItems(Array.isArray(data.items) ? data.items : []); setTotal(data.total || 0); setPageCount(data.pageCount || 1);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Ma’lumotlarni yuklashda xatolik.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [initialTable, page, submittedSearch, submittedStatus, retry]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setPage(1); setSubmittedSearch(search.trim()); setSubmittedStatus(status); };
  const statusOptions = initialTable === 'listings'
    ? [['ACTIVE', 'Faol'], ['DRAFT', 'Qoralama'], ['SOLD', 'Sotilgan'], ['REJECTED', 'Rad etilgan'], ['INACTIVE', 'Nofaol']]
    : initialTable === 'requests'
      ? [['OPEN', 'Ochiq'], ['CLOSED', 'Yopilgan'], ['FULFILLED', 'Topilgan'], ['EXPIRED', 'Muddati tugagan']]
      : [['COMPLETED', 'Bajarilgan'], ['PENDING', 'Kutilmoqda'], ['REJECTED', 'Rad etilgan']];

  return (
    <section className="overflow-hidden rounded-md border border-[var(--border)] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] px-4 py-4 sm:px-5">
        <div><h2 className="text-base font-semibold">{TITLES[initialTable]}</h2><p className="mt-1 text-xs text-[var(--muted)]">Jami {total.toLocaleString('uz-UZ')} ta yozuv</p></div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {initialTable === 'listings' && <Button onClick={() => setCreateOpen(true)}>Detal e’loni qo‘shish</Button>}
          <form onSubmit={submitSearch} role="search" className="flex min-w-0 flex-1 sm:w-72 sm:flex-none">
            <label className="sr-only" htmlFor="admin-record-search">Qidirish</label>
            <input id="admin-record-search" name="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={initialTable === 'listings' ? 'E’lon yoki sotuvchi…' : initialTable === 'requests' ? 'Detal yoki hudud…' : 'Hisob egasi yoki izoh…'} className="min-h-10 min-w-0 flex-1 rounded-l-md border border-r-0 border-[var(--border)] px-3 text-sm" />
            <select aria-label="Holat bo‘yicha saralash" name="status" value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-10 border border-r-0 border-[var(--border)] bg-white px-2 text-sm"><option value="">Barcha holatlar</option>{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <button type="submit" aria-label="Qidirish va filtrlash" className="inline-flex min-h-10 items-center rounded-r-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 hover:bg-slate-200"><Search aria-hidden="true" className="size-4" /></button>
          </form>
          <button type="button" onClick={() => setRetry((value) => value + 1)} disabled={loading} aria-label="Ro‘yxatni yangilash" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[var(--border)] px-3 text-sm hover:bg-slate-50 disabled:opacity-50"><RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />Yangilash</button>
        </div>
      </div>
      {error ? <div role="alert" className="m-4 rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>
        : loading ? <p role="status" className="p-10 text-center text-sm text-[var(--muted)]">Ma’lumotlar yuklanmoqda…</p>
          : <AdminRecordsTable items={items} page={page} pageCount={pageCount} onPageChange={setPage} listings={initialTable === 'listings'} onListingUpdated={() => setRetry(value => value + 1)} />}
      {createOpen && <AdminListingCreateDialog onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); setPage(1); setSubmittedSearch(''); setSubmittedStatus(''); setSearch(''); setStatus(''); setRetry(value => value + 1); }} />}
    </section>
  );
}
