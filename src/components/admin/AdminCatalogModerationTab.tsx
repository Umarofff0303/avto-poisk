'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import type { ModerationListing } from './types';
import { AdminFitmentReview } from './AdminFitmentReview';
import { AdminVehicleImageManager } from './AdminVehicleImageManager';

interface BrandOption { id: string; name: string }
interface AdminCatalogModerationTabProps { pendingListings: ModerationListing[]; listingError?: string }

const statusLabels: Record<string, string> = { ACTIVE: 'Faol', DRAFT: 'Qoralama', SOLD: 'Sotilgan', REJECTED: 'Rad etilgan', INACTIVE: 'Nofaol' };

export function AdminCatalogModerationTab({ pendingListings, listingError }: AdminCatalogModerationTabProps) {
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [brandId, setBrandId] = useState('');
  const [modelName, setModelName] = useState('');
  const [vinPrefixes, setVinPrefixes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/catalog', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Brendlarni yuklab bo‘lmadi.');
        setBrands(Array.isArray(result.brands) ? result.brands : []);
        if (result.brands?.[0]) setBrandId(result.brands[0].id);
      })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Brendlarni yuklab bo‘lmadi.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const addModel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSaving(true);
    try {
      const response = await fetch('/api/admin/catalog', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ brandId, name: modelName.trim(), vinPrefixes: vinPrefixes.split(',').map((value) => value.trim()).filter(Boolean) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Model qo‘shilmadi.');
      setModelName(''); setVinPrefixes(''); toast.success('Avtomobil modeli katalogga qo‘shildi.');
    } catch (failure) { toast.error(failure instanceof Error ? failure.message : 'Model qo‘shishda xatolik.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={addModel} className="max-w-xl space-y-5">
        <div><h2 className="text-base font-semibold">Model qo‘shish</h2><p className="mt-1 text-sm text-[var(--muted)]">Avtomobil katalogida yangi model yarating.</p></div>
        {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <label className="block text-sm font-medium">Brend<select name="brandId" required disabled={loading || brands.length === 0} value={brandId} onChange={(event) => setBrandId(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] bg-white px-3">{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label>
        <label className="block text-sm font-medium">Model nomi<input name="modelName" required maxLength={100} value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="Masalan: Cobalt" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3" /></label>
        <label className="block text-sm font-medium">VIN prefikslari<p className="mt-1 text-xs font-normal text-[var(--muted)]">Vergul bilan ajrating.</p><input name="vinPrefixes" value={vinPrefixes} onChange={(event) => setVinPrefixes(event.target.value)} placeholder="Masalan: XWB4, KL1S…" className="mt-1.5 min-h-10 w-full rounded-md border border-[var(--border)] px-3" /></label>
        <button type="submit" disabled={saving || loading || !brandId} className="min-h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50">{saving ? 'Saqlanmoqda…' : 'Modelni qo‘shish'}</button>
      </form>

      <section>
        <h2 className="border-b border-[var(--border)] pb-3 text-base font-semibold">Yaqinda joylangan e’lonlar</h2>
        {listingError ? <p role="alert" className="py-5 text-sm text-red-700">{listingError}</p> : pendingListings.length ? <ul className="divide-y divide-[var(--border)]">{pendingListings.slice(0, 20).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-[var(--muted)]">{item.sellerName} · {new Intl.NumberFormat('uz-UZ').format(item.priceUzs)} so‘m</p></div><span className="rounded bg-[var(--surface-muted)] px-2 py-1 text-xs text-[var(--muted)]">{statusLabels[item.status] || 'Noma’lum holat'}</span></li>)}</ul> : <p className="py-8 text-sm text-[var(--muted)]">Hozircha e’lonlar mavjud emas.</p>}
        <p className="mt-4 rounded-md bg-[var(--surface-muted)] p-3 text-xs leading-5 text-[var(--muted)]">E’lon holatini bu sahifadan o‘zgartirib bo‘lmaydi. Ro‘yxat faqat ko‘rish uchun.</p>
      </section>
      <AdminFitmentReview />
      <AdminVehicleImageManager />
    </div>
  );
}
