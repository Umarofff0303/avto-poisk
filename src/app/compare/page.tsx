'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useCompare } from '@/context/CompareContext';
import { useCurrency } from '@/context/CurrencyContext';
import { useCatalog } from '@/context/CatalogContext';
import { formatSpaceGroupedNumber } from '@/lib/format-price';

interface CompareListing {
  id: string;
  title: string;
  category?: string | null;
  oemNumber?: string | null;
  condition: string;
  origin: string | null;
  priceUzs: number;
  priceUsd: number;
  carModels: string[];
  region?: string | null;
  sellerName?: string | null;
  deliveryAvailable: boolean;
  fitmentStatus: string;
  sellerRating: number | null;
}

function rowValue(item: CompareListing, key: keyof CompareListing) {
  if (key === 'priceUzs' || key === 'priceUsd') return null;
  if (key === 'condition') return { NEW: 'Yangi', USED: 'Ishlatilgan', ORIGINAL: 'Original', ANALOG: 'Analog' }[item.condition] || 'Ko‘rsatilmagan';
  if (key === 'carModels') return item.carModels.length ? item.carModels.join(', ') : 'Moslik ko‘rsatilmagan';
  if (key === 'deliveryAvailable') return item.deliveryAvailable ? 'Bor' : 'Yo‘q';
  if (key === 'fitmentStatus') return ({ confirmed: 'Tasdiqlangan', incompatible: 'Mos emas', unknown: 'Aniqlashtiriladi', not_selected: 'Avtomobil tanlanmagan' })[item.fitmentStatus] || 'Aniqlashtiriladi';
  if (key === 'origin') return item.origin === 'ORIGINAL' ? 'Original' : item.origin === 'ANALOG' ? 'Analog' : 'Ko‘rsatilmagan';
  if (key === 'sellerRating') return item.sellerRating ? `${item.sellerRating.toFixed(1)} / 5` : 'Hali baholanmagan';
  return item[key] || 'Ko‘rsatilmagan';
}

export default function ComparePage() {
  const { items: selected, ready, remove, clear } = useCompare();
  const { currency } = useCurrency();
  const { selectedCar } = useCatalog();
  const [items, setItems] = useState<CompareListing[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || selected.length < 2) { setItems([]); return; }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/listings/compare', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: selected.map(item => item.id), configId: selectedCar?.modelId, year: selectedCar?.year }), signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Solishtirishni yuklab bo‘lmadi.');
        return result as { items: CompareListing[] };
      })
      .then(result => { if (!controller.signal.aborted) setItems(result.items); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Solishtirish ishlamadi.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [ready, selected, selectedCar?.modelId, selectedCar?.year]);

  const rows: Array<{ label: string; key: keyof CompareListing }> = [
    { label: 'Narx', key: currency === 'UZS' ? 'priceUzs' : 'priceUsd' },
    { label: 'OEM kodi', key: 'oemNumber' }, { label: 'Brend / model', key: 'carModels' },
    { label: 'Holati', key: 'condition' }, { label: 'Kelib chiqishi', key: 'origin' }, { label: 'Moslik', key: 'fitmentStatus' },
    { label: 'Sotuvchi bahosi', key: 'sellerRating' }, { label: 'Hudud', key: 'region' }, { label: 'Yetkazish', key: 'deliveryAvailable' },
    { label: 'Sotuvchi', key: 'sellerName' },
  ];

  return <main className="mx-auto min-h-[60vh] w-full max-w-[1600px] px-3 py-6 pb-24 sm:px-6">
    <Link href="/catalog" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#586573]"><ArrowLeft size={16} aria-hidden="true" />Katalogga qaytish</Link>
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#17212B]">Detallarni solishtirish</h1><p className="mt-1 text-sm text-[#586573]">{selected.length} / 4 ta detal tanlandi</p></div>
      {selected.length > 0 && <button type="button" onClick={clear} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#E4E7EC] px-3 text-sm font-semibold"><Trash2 size={16} />Hammasini o‘chirish</button>}
    </header>
    {loading && <p role="status" className="rounded-md border border-[#E4E7EC] bg-white p-5 text-sm text-[#586573]">Ma’lumot yuklanmoqda…</p>}
    {error && <p role="alert" className="rounded-md border border-[#F0B8B2] bg-white p-5 text-sm text-[#B42318]">{error}</p>}
    {!loading && !error && selected.length < 2 && <section className="rounded-md border border-[#E4E7EC] bg-white p-6 text-center">
      <h2 className="text-lg font-semibold text-[#17212B]">Solishtirish uchun yana detal tanlang</h2>
      <p className="mt-2 text-sm text-[#586573]">Bir toifadagi 2–4 ta e’lonni belgilang.</p>
      <Link href="/catalog" className="mt-4 inline-flex min-h-11 items-center rounded-md bg-[#164E63] px-4 text-sm font-semibold text-white">Katalogni ochish</Link>
    </section>}
    {!loading && items.length >= 2 && <div className="overflow-x-auto rounded-md border border-[#E4E7EC] bg-white">
      <table className="min-w-[720px] w-full border-collapse text-left text-sm">
        <thead><tr><th className="sticky left-0 z-10 min-w-36 bg-[#F7F8FA] p-3">Xususiyat</th>{items.map(item => <th key={item.id} className="min-w-56 border-l border-[#E4E7EC] p-3 align-top"><Link href={`/listings/${encodeURIComponent(item.id)}`} className="font-semibold text-[#164E63] hover:underline">{item.title}</Link><button type="button" onClick={() => remove(item.id)} className="mt-2 flex min-h-9 items-center gap-1 text-xs text-[#586573]"><Trash2 size={14} />O‘chirish</button></th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.key} className="border-t border-[#E4E7EC]"><th className="sticky left-0 bg-white p-3 font-medium text-[#586573]">{row.label}</th>{items.map(item => <td key={item.id} className="border-l border-[#E4E7EC] p-3 text-[#17212B]">{row.key === 'priceUzs' ? `${formatSpaceGroupedNumber(item.priceUzs)} so‘m` : row.key === 'priceUsd' ? `$${item.priceUsd.toFixed(2)} USD` : rowValue(item, row.key)}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </main>;
}
