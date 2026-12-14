'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Camera, LoaderCircle, ScanBarcode, Search, X } from 'lucide-react';
import { z } from 'zod';
import { useCatalog } from '@/context/CatalogContext';
import { detectOemCode } from '@/lib/oem-search';
import type { SearchSuggestion } from '@/lib/search-types';

const suggestionResponse = z.object({
  suggestions: z.array(z.object({
    id: z.string(), title: z.string(), oemNumber: z.string().nullish(),
  })),
});

const imageResponse = z.object({
  analysis: z.object({
    isAutomotive: z.boolean().optional(),
    suggestedQuery: z.string().nullish(),
    estimatedOem: z.string().nullish(),
    partNameUz: z.string().nullish(),
    confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  }),
});

export function CatalogSearch({ className = '' }: { className?: string }) {
  const { query, setQuery, selectedCar, openRequestWithOptions } = useCatalog();
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoRequest = useRef<AbortController | null>(null);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoFallback, setPhotoFallback] = useState(false);
  const oem = detectOemCode(query);
  const searchTerm = oem || query.trim();
  const showOptions = open && suggestions.length > 0;

  useEffect(() => {
    setSuggestions([]);
    setHighlighted(-1);
    if (!open || searchTerm.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({ q: searchTerm, autocomplete: 'true', limit: '5' });
      if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
      if (selectedCar?.year) params.set('year', String(selectedCar.year));
      try {
        const response = await fetch(`/api/search?${params}`, { signal: controller.signal });
        if (!response.ok) return;
        const result = suggestionResponse.safeParse(await response.json());
        if (result.success && !controller.signal.aborted) setSuggestions(result.data.suggestions);
      } catch { /* The catalog search remains available when autocomplete is offline. */ }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [searchTerm, open, selectedCar?.modelId, selectedCar?.year]);

  useEffect(() => () => photoRequest.current?.abort(), []);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  function submit(value: string) {
    const term = detectOemCode(value) || value.trim();
    setQuery(term);
    setOpen(false);
    setNote('');
    setPhoto(null);
    const params = new URLSearchParams();
    if (term) params.set('q', term);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    const existing = new URLSearchParams(window.location.search);
    for (const key of ['zone', 'condition', 'origin', 'fitOnly', 'region', 'minPrice', 'maxPrice', 'delivery', 'sort']) {
      const value = existing.get(key);
      if (value && !params.has(key)) params.set(key, value);
    }
    router.push(`/catalog${params.size ? `?${params.toString()}` : ''}`);
  }

  function choose(item: SearchSuggestion) {
    submit(oem && item.oemNumber ? item.oemNumber : item.title);
  }

  function choosePhoto(file?: File) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setNote('JPG, PNG yoki WebP rasm tanlang (8 MB gacha).');
      return;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoFallback(false);
    setNote('');
  }

  async function sendPhotoRequest() {
    if (!photo) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', photo, photo.name || 'part-request.webp');
      const response = await fetch('/api/upload', { method: 'POST', body });
      const result = z.object({ url: z.string().min(1) }).safeParse(await response.json());
      if (!response.ok || !result.success) throw new Error('Rasmni so‘rovga qo‘shib bo‘lmadi. Qayta urinib ko‘ring.');
      openRequestWithOptions({ query: query.trim(), images: [result.data.url] });
      setPhoto(null);
      setPhotoPreview('');
      setPhotoFallback(false);
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Rasmni so‘rovga qo‘shib bo‘lmadi.');
    } finally { setBusy(false); }
  }

  async function imageSearch() {
    if (!photo) return;
    photoRequest.current?.abort();
    const controller = new AbortController();
    photoRequest.current = controller;
    setBusy(true);
    setOpen(false);
    setNote('');
    try {
      const body = new FormData();
      body.append('image', photo);
      const response = await fetch('/api/ai/vision', { method: 'POST', body, signal: controller.signal });
      const raw: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 503 && raw && typeof raw === 'object' && 'fallback' in raw && raw.fallback === true) {
          setPhotoFallback(true);
          setNote('Rasm tahlili hozir ishlamaydi. Detal so‘rovi yuborishingiz mumkin.');
          return;
        }
        throw new Error('Rasm orqali qidiruv hozir ishlamayapti. OEM kodi yoki detal nomini kiriting.');
      }
      const result = imageResponse.safeParse(raw);
      const analysis = result.success ? result.data.analysis : null;
      const value = analysis?.estimatedOem?.trim() || analysis?.suggestedQuery?.trim() || analysis?.partNameUz?.trim();
      if (!value || analysis?.isAutomotive === false) throw new Error('Rasmdagi detal aniqlanmadi. Boshqa rasmni sinab ko‘ring.');
      if (!controller.signal.aborted && analysis?.confidence === 'LOW') {
        setQuery(value.slice(0, 200));
        setNote('Topilgan nomni tekshiring, so‘ng qidiring.');
        setPhoto(null);
        setPhotoPreview('');
      } else if (!controller.signal.aborted) {
        setPhotoPreview('');
        submit(value.slice(0, 200));
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        const message = error instanceof Error ? error.message : '';
        setNote(message === 'Failed to fetch' || error instanceof TypeError
          ? 'Rasm orqali qidiruv xizmatiga ulanib bo‘lmadi. Internetni tekshiring yoki detal nomi bilan qidiring.'
          : message || 'Rasmni yuklab bo‘lmadi. Boshqa rasmni sinab ko‘ring.');
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <form role="search" aria-label="Ehtiyot qism qidirish" className={`relative min-w-0 ${className}`}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onSubmit={event => { event.preventDefault(); submit(searchTerm); }}>
    <div className="flex items-stretch gap-2">
      <div className="flex h-11 min-w-0 flex-1 items-center rounded border border-[#E2E5EA] bg-white text-slate-900 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20">
        {oem ? <span className="ml-2 flex items-center gap-1 rounded bg-slate-100 px-1.5 py-1 font-mono text-[10px] font-bold text-slate-600"><ScanBarcode size={13} aria-hidden="true" />OEM</span>
          : <Search size={18} className="ml-3 shrink-0 text-slate-500" aria-hidden="true" />}
        <input ref={input} aria-label="OEM yoki detal nomi" role="combobox" aria-autocomplete="list"
          aria-controls={showOptions ? `${id}-options` : undefined} aria-expanded={showOptions}
          aria-activedescendant={showOptions && highlighted >= 0 ? `${id}-option-${highlighted}` : undefined}
          autoComplete="off" maxLength={200} enterKeyHint="search" value={query}
          onChange={event => {
            photoRequest.current?.abort();
            setBusy(false);
            setQuery(event.target.value);
            setOpen(true);
            setNote('');
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={event => {
            if (event.key === 'Escape') { setOpen(false); return; }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              if (suggestions.length) {
                const next = event.key === 'ArrowDown' ? highlighted + 1 : highlighted <= 0 ? suggestions.length - 1 : highlighted - 1;
                setHighlighted(next % suggestions.length);
              }
            } else if (event.key === 'Enter' && showOptions && suggestions[highlighted]) {
              event.preventDefault();
              choose(suggestions[highlighted]);
            }
          }}
          placeholder="OEM kodi yoki detal nomi"
          className={`h-full min-w-0 flex-1 rounded border-0 bg-transparent px-2 text-sm placeholder:text-slate-500 focus-visible:!outline-none ${oem ? 'font-mono tabular-nums' : ''}`} />
        {query && <button type="button" aria-label="Qidiruvni tozalash" className="grid size-11 shrink-0 place-items-center rounded text-slate-600 hover:text-slate-900"
          onClick={() => { setQuery(''); setOpen(false); input.current?.focus(); }}><X size={15} /></button>}
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; choosePhoto(file); }} />
        <button type="button" aria-label="Rasm orqali qidirish" title="Rasm orqali qidirish" disabled={busy}
          onClick={() => fileInput.current?.click()} className="inline-flex size-11 shrink-0 items-center justify-center rounded border-l border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60">
          {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Camera size={18} />}
        </button>
      </div>
      <button type="submit" className="inline-flex h-11 shrink-0 items-center justify-center rounded border border-[var(--accent)] bg-[var(--accent)] px-3 text-sm font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] sm:px-5">Qidirish</button>
    </div>
    {showOptions && <ul role="listbox" id={`${id}-options`} aria-label="Qidiruv tavsiyalari"
      className="absolute inset-x-0 top-full z-50 mt-1 rounded border border-[#D1D1D6] bg-white p-1 text-slate-900">
      {suggestions.map((item, index) => <li role="option" aria-selected={index === highlighted} key={item.id} id={`${id}-option-${index}`}
        onMouseDown={event => event.preventDefault()} onMouseMove={() => setHighlighted(index)} onClick={() => choose(item)}
        className={`flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-sm ${index === highlighted ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
        <span className="min-w-0 truncate">{item.title}</span>
        {item.oemNumber && <span className="max-w-[45%] truncate font-mono text-xs tabular-nums text-slate-600">{item.oemNumber}</span>}
      </li>)}
    </ul>}
    {busy && <span className="sr-only" role="status">Rasm tahlil qilinmoqda</span>}
    {note && <p role="alert" className="absolute inset-x-0 top-full z-[60] mt-1 flex items-center justify-between gap-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <span>{note}</span>{photoFallback && <button type="button" disabled={busy} onClick={() => void sendPhotoRequest()} className="min-h-9 shrink-0 rounded border border-amber-300 px-2 font-semibold disabled:opacity-50">Rasm bilan so‘rov</button>}<button type="button" onClick={() => setNote('')} aria-label="Xabarni yopish" className="shrink-0 rounded p-1 hover:bg-amber-100"><X size={15} /></button>
    </p>}
    {photoPreview && <div role="dialog" aria-modal="true" aria-labelledby={`${id}-photo-title`} className="fixed inset-0 z-[100] grid place-items-center bg-[#17212B]/45 p-4">
      <div className="w-full max-w-md rounded-md border border-[#E4E7EC] bg-white p-4 text-[#17212B]">
        <div className="flex items-start justify-between gap-3"><div><h2 id={`${id}-photo-title`} className="text-base font-semibold">Rasmni tekshiring</h2><p className="mt-1 text-sm text-[#586573]">Rasm orqali detal qidirilsinmi?</p></div><button type="button" onClick={() => setPhotoPreview('')} aria-label="Rasmni yopish" className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-[#F7F8FA]"><X size={18} /></button></div>
        <Image src={photoPreview} alt="Qidiruv uchun tanlangan detal rasmi" width={640} height={480} unoptimized className="mt-4 max-h-72 w-full rounded-md bg-[#F1F3F5] object-contain" />
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setPhotoPreview('')} className="min-h-11 rounded-md border border-[#E4E7EC] px-4 text-sm font-semibold">Bekor qilish</button><button type="button" disabled={busy} onClick={() => void imageSearch()} className="min-h-11 rounded-md bg-[#164E63] px-4 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Tahlil qilinmoqda…' : 'Rasm bilan qidirish'}</button></div>
      </div>
    </div>}
  </form>;
}
