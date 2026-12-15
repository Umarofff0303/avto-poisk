'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';

interface CustomerRequest {
  id: string;
  partName: string;
  carBrand: string;
  carModel: string;
  year: number | null;
  condition: string | null;
  region: string | null;
  status: string;
  offersCount: number;
  createdAt: string;
}

interface RequestListResponse {
  requests: CustomerRequest[];
  total: number;
}

const conditionLabel: Record<string, string> = { NEW: 'Yangi', USED: 'Ishlatilgan', ORIGINAL: 'Original', ANALOG: 'Analog' };

export default function SellerRequestsPage() {
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/requests?limit=40&offset=${page * 40}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json() as RequestListResponse & { message?: string };
        if (!response.ok) throw new Error(data.message || 'So‘rovlarni yuklab bo‘lmadi.');
        if (!controller.signal.aborted) {
          setRequests(data.requests);
          setTotal(data.total);
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'So‘rovlarni yuklab bo‘lmadi.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, retry]);

  const visibleRequests = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('uz');
    if (!normalized) return requests;
    return requests.filter((item) => `${item.partName} ${item.carBrand} ${item.carModel} ${item.region || ''}`.toLocaleLowerCase('uz').includes(normalized));
  }, [query, requests]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--foreground)]">Mijoz so‘rovlari</h1>
          <p className="mt-1 text-sm text-slate-500">Kerakli detal bo‘yicha taklif yuboring.</p>
        </div>
        <span className="text-sm text-slate-500">Ochiq so‘rovlar: <strong className="font-semibold text-[var(--foreground)]">{loading ? '—' : total}</strong></span>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 border border-[var(--border)] bg-white p-3">
        <label className="field-group flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded border border-[var(--border)] px-3 text-slate-500">
          <Search size={16} aria-hidden="true" />
          <input aria-label="Detal, avtomobil yoki hudud bo‘yicha qidirish" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Detal, avtomobil yoki hudud" className="w-full border-0 bg-transparent text-sm outline-none focus-visible:outline-none" />
        </label>
        <span className="px-2 text-xs text-slate-500">Joriy sahifadagi natijalar</span>
      </div>

      {error ? <div role="alert" className="border border-red-200 bg-white p-5 text-sm text-red-700">{error}<button type="button" onClick={() => setRetry((value) => value + 1)} className="ml-3 font-semibold underline">Qayta urinish</button></div> : loading ? <div role="status" className="border border-[var(--border)] bg-white p-10 text-center text-sm text-slate-500">So‘rovlar yuklanmoqda…</div> : visibleRequests.length ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-white">
          <table className="seller-requests w-full md:min-w-[760px] border-collapse text-left">
            <caption className="sr-only">Mijozlarning ochiq ehtiyot qism so‘rovlari</caption>
            <thead className="border-b border-[var(--border)] bg-[#F0F2F5] text-xs font-semibold text-slate-600">
              <tr>{['Detal', 'Avtomobil', 'Holati', 'Hudud', 'Takliflar', 'Sana', ''].map((label) => <th key={label || 'action'} scope="col" className="px-4 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {visibleRequests.map((request) => (
                <tr key={request.id} className="hover:bg-slate-50">
                  <td data-label="Detal" className="px-4 py-3"><strong className="block text-sm font-medium">{request.partName}</strong>{request.condition && <span className="mt-1 block text-xs text-slate-500">{conditionLabel[request.condition] || request.condition}</span>}</td>
                  <td data-label="Avtomobil" className="px-4 py-3 text-sm">{request.carBrand} {request.carModel}{request.year ? ` · ${request.year}` : ''}</td>
                  <td data-label="Holat" className="px-4 py-3 text-sm text-slate-600">Ochiq</td>
                  <td data-label="Hudud" className="px-4 py-3 text-sm text-slate-600">{request.region || 'Ko‘rsatilmagan'}</td>
                  <td data-label="Takliflar" className="px-4 py-3 text-sm tabular-nums">{request.offersCount}</td>
                  <td data-label="Sana" className="px-4 py-3 text-sm text-slate-600">{new Date(request.createdAt).toLocaleDateString('uz-UZ')}</td>
                  <td data-label="Amal" className="px-4 py-3"><Link href={`/requests/${request.id}?action=offer`} className="inline-flex h-9 items-center gap-1 rounded border border-[var(--border)] px-3 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]">Taklif berish <ArrowUpRight size={14} aria-hidden="true" /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="border border-[var(--border)] bg-white px-5 py-12 text-center text-sm text-slate-500">{query ? 'Qidiruvga mos so‘rov topilmadi.' : 'Hozircha ochiq mijoz so‘rovi yo‘q.'}</div>}

      {!loading && !error && total > 40 && <div className="mt-4 flex items-center justify-end gap-3">
        <button type="button" aria-label="Oldingi sahifa" disabled={page === 0} onClick={() => setPage((value) => value - 1)} className="rounded border border-[var(--border)] bg-white p-2 disabled:opacity-40"><ChevronLeft size={16} /></button>
        <span className="text-xs tabular-nums text-slate-600">{page + 1} / {Math.ceil(total / 40)}</span>
        <button type="button" aria-label="Keyingi sahifa" disabled={(page + 1) * 40 >= total} onClick={() => setPage((value) => value + 1)} className="rounded border border-[var(--border)] bg-white p-2 disabled:opacity-40"><ChevronRight size={16} /></button>
      </div>}
    </div>
  );
}
