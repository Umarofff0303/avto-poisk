'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  }),
});

export function CatalogSearch({ className = '' }: { className?: string }) {
  const { query, setQuery, selectedCar } = useCatalog();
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
    }, 160);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [searchTerm, open, selectedCar?.modelId, selectedCar?.year]);

  useEffect(() => () => photoRequest.current?.abort(), []);

  function submit(value: string) {
    const term = detectOemCode(value) || value.trim();
    setQuery(term);
    setOpen(false);
    setNote('');
    const params = new URLSearchParams();
    if (term) params.set('q', term);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    const existing = new URLSearchParams(window.location.search);
    for (const key of ['zone', 'condition', 'region', 'minPrice', 'maxPrice', 'delivery', 'sort']) {
      const value = existing.get(key);
      if (value && !params.has(key)) params.set(key, value);
    }
    router.push(`/catalog${params.size ? `?${params.toString()}` : ''}`);
  }

  function choose(item: SearchSuggestion) {
    submit(oem && item.oemNumber ? item.oemNumber : item.title);
  }

  async function imageSearch(file?: File) {
    if (!file) return;
    photoRequest.current?.abort();
    const controller = new AbortController();
    photoRequest.current = controller;
    setBusy(true);
    setOpen(false);
    setNote('');
    try {
      const body = new FormData();
      body.append('image', file);
      const response = await fetch('/api/ai/vision', { method: 'POST', body, signal: controller.signal });
      if (!response.ok) throw new Error('Rasm orqali qidiruv hozir ishlamayapti. OEM kodi yoki detal nomini kiriting.');
      const result = imageResponse.safeParse(await response.json());
      const analysis = result.success ? result.data.analysis : null;
      const value = analysis?.estimatedOem?.trim() || analysis?.suggestedQuery?.trim() || analysis?.partNameUz?.trim();
      if (!value || analysis?.isAutomotive === false) throw new Error('Rasmdagi detal aniqlanmadi. Boshqa rasmni sinab ko‘ring.');
      if (!controller.signal.aborted) submit(value.slice(0, 200));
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
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void imageSearch(file); }} />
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
      <span>{note}</span><button type="button" onClick={() => setNote('')} aria-label="Xabarni yopish" className="shrink-0 rounded p-1 hover:bg-amber-100"><X size={15} /></button>
    </p>}
  </form>;
}
