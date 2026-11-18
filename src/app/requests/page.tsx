'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ChevronRight, Plus } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { Button } from '@/components/ui/Button';
interface RequestItem { id: string; partName: string; carBrand?: string; carModel: string; year?: number; createdAt: string; status?: string; offersCount?: number }
const STATUS_LABELS: Record<string, string> = { OPEN: 'Taklif kutilmoqda', CLOSED: 'Yopilgan', FULFILLED: 'Topildi', EXPIRED: 'Muddati tugagan' };
export default function MyRequestsPage() {
  const { status } = useSession();
  const { openRequest } = useCatalog();
  const [items, setItems] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (status === 'loading') return;
    if (status === 'unauthenticated') {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem('avtopoisk_recent_requests') || '[]');
        setItems(Array.isArray(saved) ? saved.filter((item): item is RequestItem => item && typeof item.id === 'string' && typeof item.partName === 'string') : []);
      } catch { setItems([]); }
      setLoading(false); return;
    }
    const controller = new AbortController(); setLoading(true); setError('');
    fetch(`/api/requests?mine=true&limit=20&offset=${page * 20}`, { signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'So‘rovlar yuklanmadi.');
      if (!controller.signal.aborted) { setItems(data.requests); setTotal(data.total); }
    }).catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Xatolik yuz berdi.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, page, retry]);
  return <div className="mx-auto max-w-3xl px-4 py-6"><div className="mb-4 flex items-center justify-between gap-3"><h1 className="text-xl font-semibold">So‘rovlarim</h1><Button onClick={openRequest} className="h-9 px-3"><Plus size={15} />Yangi so‘rov</Button></div>
    {status === 'unauthenticated' && <p className="mb-4 rounded border border-gray-300 bg-white p-3 text-xs text-gray-600">Bu qurilmada yuborgan so‘rovlaringiz. <Link href="/login?callbackUrl=/requests" className="font-semibold underline">Barcha so‘rovlarni ko‘rish uchun kiring.</Link></p>}
    {loading ? <p role="status" className="py-8 text-center text-sm text-gray-500">Yuklanmoqda…</p> : error ? <div role="alert" className="rounded border border-red-200 bg-white p-4 text-sm"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 underline">Qayta urinish</button></div> : items.length ? <div className="divide-y divide-gray-200 rounded border border-gray-300 bg-white">{items.map(item => <Link key={item.id} href={`/requests/${encodeURIComponent(item.id)}`} className="flex items-center gap-3 p-4 hover:bg-gray-50"><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">{item.partName}</h2><p className="mt-1 text-xs text-gray-500">{item.carBrand} {item.carModel} {item.year && <span className="font-mono">({item.year})</span>}</p><p className="mt-2 text-xs text-gray-500">{item.status ? STATUS_LABELS[item.status] : 'So‘rovni ochish'}{item.offersCount !== undefined && <span className="ml-3 font-mono tabular-nums">{item.offersCount} taklif</span>}</p></div><ChevronRight size={16} className="text-gray-400" /></Link>)}</div> : <div className="rounded border border-gray-300 bg-white p-6 text-center"><h2 className="font-semibold">Hali so‘rov qoldirmagansiz</h2><p className="mb-4 mt-2 text-sm text-gray-500">Detal nomi va rasmini yuboring — sotuvchilar narx taklif qiladi.</p><Button onClick={openRequest}>So‘rov qoldirish</Button></div>}
    {status === 'authenticated' && total > 20 && <div className="mt-4 flex justify-end gap-3"><button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)} className="text-sm disabled:opacity-30">Oldingi</button><span className="font-mono text-sm">{page + 1} / {Math.ceil(total / 20)}</span><button type="button" disabled={(page + 1) * 20 >= total} onClick={() => setPage(value => value + 1)} className="text-sm disabled:opacity-30">Keyingi</button></div>}
  </div>;
}
