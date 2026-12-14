'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';

interface FitmentRow {
  listingId: string;
  carModelId: string;
  title: string;
  seller: string;
  model: string;
}

export function AdminFitmentReview() {
  const [items, setItems] = useState<FitmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [sources, setSources] = useState<Record<string, string>>({});
  const [years, setYears] = useState<Record<string, { from: string; to: string }>>({});

  async function load(signal?: AbortSignal) {
    try {
      const response = await fetch('/api/admin/fitments', { signal, cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error('Mosliklar yuklanmadi.');
      setItems(Array.isArray(result.items) ? result.items : []);
    } catch (error) {
      if (!signal?.aborted) toast.error(error instanceof Error ? error.message : 'Mosliklar yuklanmadi.');
    } finally { if (!signal?.aborted) setLoading(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  async function setStatus(item: FitmentRow, status: 'CONFIRMED' | 'INCOMPATIBLE') {
    const key = `${item.listingId}:${item.carModelId}`;
    const source = sources[key]?.trim() || '';
    if (!source.startsWith('https://')) { toast.error('Tasdiqlash uchun manba HTTPS havolasini kiriting.'); return; }
    setSaving(key);
    try {
      const response = await fetch('/api/admin/fitments', {
        method: 'PATCH', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId: item.listingId, carModelId: item.carModelId, status, source,
          yearFrom: years[key]?.from ? Number(years[key].from) : null,
          yearTo: years[key]?.to ? Number(years[key].to) : null }),
      });
      if (!response.ok) throw new Error('Moslik yangilanmadi.');
      setItems(current => current.filter(row => `${row.listingId}:${row.carModelId}` !== key));
      toast.success(status === 'CONFIRMED' ? 'Moslik tasdiqlandi.' : 'Mos emas deb belgilandi.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Moslik yangilanmadi.'); }
    finally { setSaving(''); }
  }

  return <section className="mt-8 border-t border-[var(--border)] pt-6 xl:col-span-2">
    <div className="mb-4"><h2 className="text-base font-semibold">Detal mosligini tekshirish</h2><p className="mt-1 text-sm text-[var(--muted)]">Tasdiqlashdan keyingina mos deb ko‘rsatiladi.</p></div>
    {loading ? <p role="status" className="py-5 text-sm text-[var(--muted)]">Mosliklar yuklanmoqda…</p>
      : items.length ? <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-white">{items.map(item => {
        const key = `${item.listingId}:${item.carModelId}`;
        const source = sources[key]?.trim() || '';
        return <li key={key} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-[var(--muted)]">{item.model} · {item.seller}</p></div>
          <div className="flex w-full flex-wrap items-end gap-2">
            <label className="min-w-52 flex-1 text-xs font-medium">Tasdiq manbasi URL<input type="url" value={sources[key] || ''} onChange={event => setSources(current => ({ ...current, [key]: event.target.value }))} placeholder="https://…" className="mt-1 min-h-10 w-full rounded-md border border-[var(--border)] px-2" /></label>
            <label className="w-24 text-xs font-medium">Yildan<input type="number" min={1950} max={2100} value={years[key]?.from || ''} onChange={event => setYears(current => ({ ...current, [key]: { from: event.target.value, to: current[key]?.to || '' } }))} className="mt-1 min-h-10 w-full rounded-md border border-[var(--border)] px-2" /></label>
            <label className="w-24 text-xs font-medium">Yilgacha<input type="number" min={1950} max={2100} value={years[key]?.to || ''} onChange={event => setYears(current => ({ ...current, [key]: { from: current[key]?.from || '', to: event.target.value } }))} className="mt-1 min-h-10 w-full rounded-md border border-[var(--border)] px-2" /></label>
            <button type="button" disabled={saving === key || !source.startsWith('https://')} onClick={() => void setStatus(item, 'INCOMPATIBLE')} className="min-h-10 rounded-md border border-[var(--border)] px-3 text-xs font-semibold disabled:opacity-50">Mos emas</button><button type="button" disabled={saving === key || !source.startsWith('https://')} onClick={() => void setStatus(item, 'CONFIRMED')} className="min-h-10 rounded-md bg-[#164E63] px-3 text-xs font-semibold text-white disabled:opacity-50">Tasdiqlash</button>
          </div>
        </li>;
      })}</ul> : <p className="rounded-md border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">Tekshiriladigan moslik yo‘q.</p>}
  </section>;
}
