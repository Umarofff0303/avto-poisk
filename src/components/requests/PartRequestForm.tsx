'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Send } from 'lucide-react';
import { CarSelector, type SelectedCar } from '@/components/search/CarSelector';
import { ImageUploader } from '@/components/upload/ImageUploader';
import { Button } from '@/components/ui/Button';
import { LISTING_CONDITIONS, REGIONS } from '@/lib/catalog';

export function PartRequestForm({ initialQuery = '', initialCar = null, initialImages = [], compact = false, onSuccess }: { initialQuery?: string; initialCar?: SelectedCar | null; initialImages?: string[]; compact?: boolean; onSuccess?: () => void }) {
  const router = useRouter();
  const [partName, setPartName] = useState(initialQuery);
  const [car, setCar] = useState<SelectedCar | null>(initialCar);
  const [phone, setPhone] = useState('');
  const [images, setImages] = useState<string[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  const [condition, setCondition] = useState('');
  const [region, setRegion] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [editCar, setEditCar] = useState(!initialCar?.modelId);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (!car?.modelId) { setEditCar(true); setError('So‘rovni mos sotuvchilarga yuborish uchun mashinani tanlang.'); return; }
    const buyerPhone = phone.replace(/[\s()-]/g, '');
    if (!/^\+998\d{9}$/.test(buyerPhone)) { setError('Telefonni +998XXXXXXXXX ko‘rinishida kiriting.'); return; }
    if (uploading || submitting) return;
    setSubmitting(true);
    try {
      const response = await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ partName: partName.trim(), carModelId: car.modelId, carBrand: car.brandName, carModel: car.modelName, year: car.year || null, vinCode: car.vin || null, condition: condition || null, region: region || null, description: description.trim() || null, images, buyerPhone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'So‘rov yuborilmadi.');
      try {
        const recent = JSON.parse(localStorage.getItem('avtopoisk_recent_requests') || '[]');
        localStorage.setItem('avtopoisk_recent_requests', JSON.stringify([{ id: data.requestId, partName: partName.trim(), carModel: car.modelName, createdAt: new Date().toISOString() }, ...(Array.isArray(recent) ? recent : [])].slice(0, 30)));
      } catch { /* A blocked localStorage does not undo a submitted request. */ }
      onSuccess?.(); router.push(`/requests/${data.requestId}`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'So‘rov yuborilmadi.'); }
    finally { setSubmitting(false); }
  }
  return <form onSubmit={submit} className="space-y-3">
    {editCar ? <div className="rounded border border-gray-300 bg-white p-3 text-gray-800"><CarSelector initialCar={car} onSelectCar={setCar} />{car?.modelId && <button type="button" onClick={() => setEditCar(false)} className="mt-2 text-xs font-semibold underline">{car.brandName} {car.modelName} — tasdiqlash</button>}</div> : <p className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[#182230]"><span>{car?.brandName} {car?.modelName} {car?.year && <span className="font-mono tabular-nums">({car.year})</span>}</span><button type="button" onClick={() => setEditCar(true)} className="text-[var(--accent-hover)] underline underline-offset-2">O‘zgartirish</button></p>}
    <div className={`grid gap-3 ${compact ? 'sm:grid-cols-2 2xl:grid-cols-[1.3fr_1fr_1fr_auto]' : 'sm:grid-cols-2'}`}>
      <label className="block text-xs"><span className="mb-1 block">Detal nomi *</span><input required minLength={2} maxLength={200} value={partName} onChange={e => setPartName(e.target.value)} placeholder="Masalan, Cobalt old amortizator" className="catalog-input" /></label>
      <label className="block text-xs"><span className="mb-1 block">Telefon *</span><input required type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+998 90 123 45 67" className="catalog-input font-mono tabular-nums" /></label>
      <div><p className="mb-1 text-xs">Detal rasmi <span className="opacity-60">(ixtiyoriy)</span></p><ImageUploader compact initialImages={initialImages} onUploadComplete={setImages} onBusyChange={setUploading} maxImages={3} /></div>
      {compact && <Button type="submit" disabled={submitting || uploading} className="mt-5 self-start"><Send size={15} />{submitting ? 'Yuborilmoqda…' : 'Sotuvchilardan narx so‘rash'}</Button>}
    </div>
    {!compact && <>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs">Holati<select value={condition} onChange={e => setCondition(e.target.value)} className="catalog-input mt-1"><option value="">Farqi yo‘q</option>{Object.entries(LISTING_CONDITIONS).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}</select></label><label className="text-xs">Hudud<select value={region} onChange={e => setRegion(e.target.value)} className="catalog-input mt-1"><option value="">Barcha hududlar</option>{REGIONS.map(value => <option key={value}>{value}</option>)}</select></label></div>
      <label className="block text-xs">Qo‘shimcha izoh<textarea value={description} maxLength={2000} onChange={e => setDescription(e.target.value)} rows={2} className="catalog-input mt-1 !h-auto py-2" placeholder="Chap tomon, motor hajmi, rang…" /></label>
      <Button type="submit" disabled={submitting || uploading} className="w-full"><Send size={15} />{submitting ? 'Yuborilmoqda…' : 'Sotuvchilardan narx so‘rash'}</Button>
    </>}
    {error && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
  </form>;
}
