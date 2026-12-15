'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Seller { id: string; name: string | null; storeName: string | null; email: string | null }
interface Props { onClose: () => void; onCreated: () => void }
const field = 'min-h-11 w-full rounded-lg border border-[var(--border)] bg-white px-3 text-sm';

export function AdminListingCreateDialog({ onClose, onCreated }: Props) {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [sellerId, setSellerId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/admin/sellers?role=SELLER', { signal: controller.signal })
      .then(async response => response.ok ? response.json() as Promise<Seller[]> : [])
      .then(items => { if (!controller.signal.aborted) { setSellers(items); setSellerId(items[0]?.id || ''); } })
      .catch(() => { if (!controller.signal.aborted) setError('Sotuvchilar ro‘yxati yuklanmadi.'); });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/admin/listings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sellerId,
          title: form.get('title'),
          oemNumber: form.get('oemNumber'),
          category: form.get('category'),
          condition: form.get('condition'),
          priceUzs: form.get('priceUzs'),
          description: form.get('description'),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'E’lon saqlanmadi.');
      onCreated();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'E’lon saqlanmadi.');
    } finally {
      setSaving(false);
    }
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="admin-listing-title" className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--border)] bg-white p-5">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div><h2 id="admin-listing-title" className="text-lg font-semibold">Detal e’loni qo‘shish</h2><p className="mt-1 text-sm text-[var(--muted)]">E’lon tanlangan sotuvchi nomidan chiqadi.</p></div>
        <Button variant="ghost" aria-label="Yopish" onClick={onClose} className="size-11 p-0"><X size={18} /></Button>
      </header>
      <form onSubmit={event => void submit(event)} className="grid gap-4">
        <label className="grid gap-1.5 text-sm font-medium">Sotuvchi
          <select required className={field} value={sellerId} onChange={event => setSellerId(event.target.value)}>
            <option value="">Sotuvchini tanlang</option>{sellers.map(seller => <option key={seller.id} value={seller.id}>{seller.storeName || seller.name || seller.email}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Detal nomi
          <input required name="title" minLength={3} maxLength={180} className={field} placeholder="Masalan, Cobalt old fara" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">OEM raqami
            <input name="oemNumber" maxLength={80} className={field} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">Toifa
            <input name="category" maxLength={80} className={field} placeholder="Dvigatel, kuzov…" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">Narxi, so‘m
            <input required name="priceUzs" type="number" min="1" step="1" className={field} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">Holati
            <select name="condition" className={field}><option value="NEW">Yangi</option><option value="USED">Ishlatilgan</option></select>
          </label>
        </div>
        <label className="grid gap-1.5 text-sm font-medium">Tavsif
          <textarea name="description" maxLength={5000} rows={3} className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm" />
        </label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {!sellers.length && !error && <p role="status" className="text-sm text-[var(--muted)]">Sotuvchi hisoblari yuklanmoqda…</p>}
        <footer className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
          <Button variant="secondary" onClick={onClose}>Bekor qilish</Button>
          <Button type="submit" disabled={saving || !sellerId}>{saving ? 'Saqlanmoqda…' : 'E’lonni joylash'}</Button>
        </footer>
      </form>
    </section>
  </div>;
}
