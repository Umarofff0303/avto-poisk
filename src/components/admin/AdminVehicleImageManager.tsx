'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';

const ModelsSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string(), brand: z.object({ name: z.string() }) })) });
const ImagesSchema = z.object({ items: z.array(z.object({ id: z.string(), model: z.string(), isVerified: z.boolean(), imageUrl: z.string() })) });

export function AdminVehicleImageManager() {
  const [query, setQuery] = useState('');
  const [models, setModels] = useState<z.infer<typeof ModelsSchema>['items']>([]);
  const [model, setModel] = useState<z.infer<typeof ModelsSchema>['items'][number] | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [usageBasis, setUsageBasis] = useState('');
  const [items, setItems] = useState<z.infer<typeof ImagesSchema>['items']>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (model || query.trim().length < 2) { setModels([]); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/cars/search?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal })
        .then(async response => response.ok ? ModelsSchema.safeParse(await response.json()) : null)
        .then(result => { if (!controller.signal.aborted) setModels(result?.success ? result.data.items.slice(0, 6) : []); })
        .catch(() => {});
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, model]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/admin/vehicle-images', { signal: controller.signal, cache: 'no-store' })
      .then(async response => response.ok ? ImagesSchema.safeParse(await response.json()) : null)
      .then(result => { if (!controller.signal.aborted && result?.success) setItems(result.data.items); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function saveImage() {
    if (!model) return;
    setSaving(true);
    try {
      const response = await fetch('/api/admin/vehicle-images', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ carModelId: model.id, imageUrl, sourceUrl, usageBasis }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Rasm saqlanmadi.');
      setImageUrl(''); setSourceUrl(''); setUsageBasis(''); setModel(null); setQuery('');
      toast.success('Tasdiqlangan avtomobil rasmi qo‘shildi.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Rasm saqlanmadi.'); }
    finally { setSaving(false); }
  }

  async function removeImage(id: string) {
    try {
      const response = await fetch('/api/admin/vehicle-images', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error('Rasm olib tashlanmadi.');
      setItems(current => current.filter(item => item.id !== id));
      toast.success('Avtomobil rasmi olib tashlandi.');
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Rasm olib tashlanmadi.'); }
  }

  return <section className="mt-8 border-t border-[var(--border)] pt-6 xl:col-span-2">
    <div className="mb-4"><h2 className="text-base font-semibold">Avtomobil rasmlari</h2><p className="mt-1 text-sm text-[var(--muted)]">Faqat manbasi va foydalanish huquqi ko‘rsatilgan rasm tasdiqlanadi.</p></div>
    <div className="grid gap-4 rounded-md border border-[var(--border)] bg-white p-4 sm:grid-cols-2">
      <div className="relative">
        <label className="block text-sm font-medium">Avtomobil modeli<input value={model ? `${model.brand.name} ${model.name}` : query} onChange={event => { setModel(null); setQuery(event.target.value); }} placeholder="Brend yoki model" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3" /></label>
        {models.length > 0 && <ul className="absolute inset-x-0 z-20 mt-1 rounded-md border border-[var(--border)] bg-white shadow-sm">{models.map(item => <li key={item.id}><button type="button" onClick={() => { setModel(item); setQuery(`${item.brand.name} ${item.name}`); setModels([]); }} className="min-h-10 w-full px-3 text-left text-sm hover:bg-slate-50">{item.brand.name} {item.name}</button></li>)}</ul>}
      </div>
      <label className="block text-sm font-medium">Rasm URL<input type="url" value={imageUrl} onChange={event => setImageUrl(event.target.value)} placeholder="https://…" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3" /></label>
      <label className="block text-sm font-medium">Manba URL<input type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="https://…" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3" /></label>
      <label className="block text-sm font-medium">Foydalanish asoslari<textarea value={usageBasis} onChange={event => setUsageBasis(event.target.value)} minLength={10} maxLength={1000} placeholder="Litsenziya, ruxsat yoki ochiq manba sharti" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3 py-2" /></label>
      <button type="button" disabled={!model || !imageUrl || !sourceUrl || usageBasis.trim().length < 10 || saving} onClick={() => void saveImage()} className="min-h-10 justify-self-start rounded-md bg-[#164E63] px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saqlanmoqda…' : 'Rasmni tasdiqlash'}</button>
    </div>
    {items.length > 0 && <ul className="mt-4 divide-y divide-[var(--border)] rounded-md border border-[var(--border)] bg-white">{items.slice(0, 8).map(item => <li key={item.id} className="flex items-center justify-between gap-3 p-3 text-sm"><span>{item.model}</span><div className="flex items-center gap-3"><span className="text-xs text-[var(--muted)]">{item.isVerified ? 'Tasdiqlangan' : 'Tasdiqlanmagan'}</span><button type="button" onClick={() => void removeImage(item.id)} className="min-h-9 px-2 text-xs font-semibold text-red-700">Olib tashlash</button></div></li>)}</ul>}
  </section>;
}
