'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CarFront, ChevronDown, LoaderCircle, Search } from 'lucide-react';
import { z } from 'zod';
import type { CarModelOption } from '@/components/search/CarModelPicker';

const modelSearchSchema = z.object({ items: z.array(z.object({
  id: z.string(), brandId: z.string(), name: z.string(), slug: z.string(),
  years: z.array(z.number()).default([]), vinPrefixes: z.array(z.string()).default([]),
  brand: z.object({ id: z.string(), name: z.string(), slug: z.string() }),
})) });
const vinDecodeSchema = z.object({
  valid: z.boolean(), year: z.number().optional(), brandId: z.string().optional(),
  brandName: z.string().optional(), modelName: z.string().optional(), error: z.string().optional(),
});

export interface SelectedCar {
  brandId?: string;
  brandName?: string;
  modelId?: string;
  modelName?: string;
  year?: number;
  vin?: string;
}

interface CarSelectorProps {
  onSelectCar: (car: SelectedCar | null) => void;
  initialCar?: SelectedCar | null;
  className?: string;
  garage?: boolean;
  layout?: 'row' | 'sidebar';
  initialMode?: 'model' | 'vin';
  action?: ReactNode;
}

type Mode = 'model' | 'vin';
const modes: Mode[] = ['model', 'vin'];
const fieldClass = 'h-11 w-full min-w-0 rounded border border-[#E2E5EA] bg-white px-3 text-sm text-[#182230] hover:border-[#CBD1DA] disabled:cursor-not-allowed disabled:bg-white disabled:text-[#667085]';

function getModelLabel(model: CarModelOption) {
  return `${model.brand.name} ${model.name}`;
}

export function CarSelector({ onSelectCar, initialCar = null, className = '', garage = false, layout = 'row', initialMode = 'model', action }: CarSelectorProps) {
  const id = useId();
  const sidebar = layout === 'sidebar';
  const lastEmitted = useRef(initialCar);
  const [car, setCar] = useState<SelectedCar | null>(initialCar);
  const [activeModel, setActiveModel] = useState<CarModelOption | null>(null);
  const [modelQuery, setModelQuery] = useState(initialCar?.modelName ? `${initialCar.brandName || ''} ${initialCar.modelName}`.trim() : '');
  const [matches, setMatches] = useState<CarModelOption[]>([]);
  const [showMatches, setShowMatches] = useState(false);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [vin, setVin] = useState(initialCar?.vin || '');
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [vinSearching, setVinSearching] = useState(false);
  const [vinCandidate, setVinCandidate] = useState<SelectedCar | null>(null);
  const [searchError, setSearchError] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!sidebar) return;
    const openVin = () => {
      if (window.location.hash === '#vehicle-selector') {
        setMode('vin');
        setMessage('');
      }
    };
    openVin();
    window.addEventListener('hashchange', openVin);
    return () => window.removeEventListener('hashchange', openVin);
  }, [sidebar]);

  useEffect(() => {
    if (initialCar === lastEmitted.current) return;
    lastEmitted.current = initialCar;
    setCar(initialCar);
    setVin(initialCar?.vin || '');
    setModelQuery(initialCar?.modelName ? `${initialCar.brandName || ''} ${initialCar.modelName}`.trim() : '');
    setActiveModel(null);
    setMessage('');
  }, [initialCar]);

  useEffect(() => {
    if (!initialCar?.modelId) return;
    const controller = new AbortController();
    fetch(`/api/cars/search?id=${encodeURIComponent(initialCar.modelId)}`, { signal: controller.signal, cache: 'force-cache' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (!controller.signal.aborted && data?.item) setActiveModel(data.item as CarModelOption); })
      .catch(() => {});
    return () => controller.abort();
  }, [initialCar?.modelId]);

  useEffect(() => {
    const query = modelQuery.trim();
    const isSelectedLabel = Boolean(car?.modelId && query.toLocaleLowerCase() === `${car.brandName || ''} ${car.modelName || ''}`.trim().toLocaleLowerCase());
    if (query.length < 3 || isSelectedLabel) {
      setMatches([]);
      setSearching(false);
      setSearchError(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setSearchError(false);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cars/search?q=${encodeURIComponent(query)}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('search');
        const data = modelSearchSchema.parse(await response.json());
        if (!controller.signal.aborted) setMatches(data.items);
      } catch {
        if (!controller.signal.aborted) { setMatches([]); setSearchError(true); }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [modelQuery, car?.modelId, car?.brandName, car?.modelName, reload]);

  function update(value: SelectedCar | null, option: CarModelOption | null = null) {
    lastEmitted.current = value;
    setCar(value);
    setActiveModel(option);
    onSelectCar(value);
  }

  function selectModel(option: CarModelOption, selectedYear = car?.year) {
    const next: SelectedCar = {
      brandId: option.brand.id,
      brandName: option.brand.name,
      modelId: option.id,
      modelName: option.name,
      year: selectedYear,
      vin: car?.vin,
    };
    update(next, option);
    setModelQuery(getModelLabel(option));
    setMatches([]);
    setShowMatches(false);
    setMessage('');
  }

  async function findVin() {
    setVinCandidate(null);
    setVinSearching(true);
    setMessage('');
    try {
      const decodeResponse = await fetch('/api/vehicles/decode', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vin }),
      });
      const decoded = vinDecodeSchema.safeParse(await decodeResponse.json());
      const parsed = decoded.success ? decoded.data : null;
      if (!decodeResponse.ok || !parsed?.valid) { setMessage(parsed?.error || 'VIN kodini tekshirib bo‘lmadi.'); return; }
      if (!parsed.modelName) {
        setMode('model');
        setModelQuery(parsed.brandName || '');
        setShowMatches(true);
        setMessage(parsed.brandName ? `${parsed.brandName} aniqlandi. Modelni qidiruvdan tanlang.` : 'VIN bo‘yicha model aniqlanmadi. Brend va modelni qidiring.');
        return;
      }
      const decodedName = parsed.modelName.split('/')[0].replace(/\s*\([^)]*\)/g, '').trim();
      const searchText = decodedName.length < 3 ? `${parsed.brandName || ''} ${decodedName}`.trim() : decodedName;
      const params = new URLSearchParams({ q: searchText });
      if (parsed.brandId) params.set('brandSlug', parsed.brandId);
      const modelResponse = await fetch(`/api/cars/search?${params}`, { cache: 'no-store' });
      const data = modelSearchSchema.parse(await modelResponse.json());
      const normalized = decodedName.toLocaleLowerCase();
      const match = data.items.find((item) => item.name.toLocaleLowerCase() === normalized)
        || data.items.find((item) => item.name.toLocaleLowerCase().includes(normalized))
        || data.items[0];
      if (!modelResponse.ok || !match) {
        setMode('model');
        setModelQuery(decodedName);
        setShowMatches(true);
        setMessage(`${decodedName} avtomobil katalogida topilmadi. Modelni qo‘lda qidiring.`);
        return;
      }
      setVinCandidate({ brandId: match.brand.id, brandName: match.brand.name, modelId: match.id, modelName: match.name, year: parsed.year, vin: vin.toUpperCase() });
      setModelQuery(getModelLabel(match));
      setMode('model');
      setMessage('Topilgan modelni tasdiqlang.');
    } catch {
      setMessage('VIN modeli bazadan aniqlanmadi. Brend va modelni qidiruvdan tanlang.');
    } finally {
      setVinSearching(false);
    }
  }

  return <div className={`min-w-0 text-[#182230] ${className}`}>
    <div className={`flex min-h-6 flex-wrap items-center justify-between gap-x-2 ${sidebar ? 'mb-3 gap-y-3' : 'mb-2 gap-y-1'}`}>
      {garage && <h2 className="flex items-center gap-2 text-sm font-semibold"><CarFront size={17} aria-hidden="true" />Avtomobil tanlash</h2>}
      <div role="tablist" aria-label="Avtomobilni tanlash usuli" className="inline-flex items-center gap-0.5 rounded bg-[#F0F2F5] p-0.5">
        {modes.map((tab) => <button key={tab} type="button" id={`${id}-${tab}`} role="tab" aria-selected={mode === tab} aria-controls={`${id}-panel`} tabIndex={mode === tab ? 0 : -1}
          onClick={() => { setMode(tab); setMessage(''); }}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'model' : event.key === 'End' ? 'vin' : mode === 'model' ? 'vin' : 'model';
            setMode(next); setMessage(''); document.getElementById(`${id}-${next}`)?.focus();
          }}
          className={`rounded px-2 py-1 text-[11px] font-semibold leading-4 ${mode === tab ? 'bg-[#0A1F44] text-white' : 'text-[#667085] hover:bg-white hover:text-[#182230]'}`}>
          {tab === 'model' ? 'Model' : <span>VIN kod <span className="font-mono tabular-nums">(XWB...)</span></span>}
        </button>)}
      </div>
    </div>

    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${mode}`} className={`grid min-w-0 ${sidebar ? 'grid-cols-1 gap-3' : 'grid-cols-[minmax(0,1fr)_minmax(88px,.36fr)] gap-1.5 sm:gap-2'}`}>
      {mode === 'model' ? <>
        <div className="relative min-w-0">
          <div className="relative">
            {searching ? <LoaderCircle aria-label="Model qidirilmoqda" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" /> : <Search aria-hidden="true" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />}
            <input aria-label="Brend yoki avtomobil modelini qidirish" role="combobox" aria-autocomplete="list" aria-expanded={showMatches && matches.length > 0} aria-controls={`${id}-models`}
              value={modelQuery} onFocus={() => setShowMatches(true)}
          onChange={(event) => { const value = event.target.value; setModelQuery(value); setShowMatches(true); setMessage(''); setVinCandidate(null); if (car) update(null); }}
              placeholder="Brend yoki modelni qidiring" autoComplete="off" className={`${fieldClass} pl-9`} />
          </div>
          {showMatches && (matches.length > 0 || searching || (modelQuery.trim().length > 0 && modelQuery.trim().length < 3)) && <ul id={`${id}-models`} role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded border border-slate-200 bg-white py-1 text-slate-900 shadow-lg">
            {searching ? <li role="status" className="px-3 py-2 text-xs text-slate-500">Modellar qidirilmoqda…</li>
              : matches.length > 0 ? matches.map((item) => <li role="option" aria-selected={item.id === car?.modelId} key={item.id}>
                <button type="button" onClick={() => selectModel(item)} className="w-full px-3 py-2 text-left text-xs hover:bg-primary-soft"><span className="text-slate-500">{item.brand.name}</span><span className="mx-1 text-slate-400">/</span><strong>{item.name}</strong></button>
              </li>) : <li className="px-3 py-2 text-xs text-slate-500">Kamida 3 ta harf kiriting.</li>}
          </ul>}
        </div>
        <label className="min-w-0">
          <span className="sr-only">Yil</span>
          <input aria-label="Avtomobil yili" className={`${fieldClass} font-mono tabular-nums`} type="number" inputMode="numeric" min={1950} max={new Date().getFullYear() + 1}
            disabled={!car?.modelId} value={car?.year || ''} placeholder="Yil"
            onChange={(event) => update({ ...car, year: event.target.value ? Number(event.target.value) : undefined }, activeModel)} />
        </label>
      </> : <div className={`col-span-full flex min-w-0 ${sidebar ? 'flex-col gap-2' : 'gap-1.5 sm:gap-2'}`}>
        <input aria-label="VIN kodi" aria-describedby={message ? `${id}-vin-status` : undefined} value={vin} maxLength={17}
          autoCapitalize="characters" autoComplete="off" spellCheck={false}
          onChange={(event) => { setVin(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMessage(''); setVinCandidate(null); if (car) update(null); }}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (!vinSearching) void findVin(); } }}
          placeholder="XWB… (17 belgi)" className={`h-11 min-w-0 rounded border border-[#E2E5EA] bg-white px-3 font-mono text-sm tabular-nums text-[#182230] placeholder:text-[#667085] ${sidebar ? 'w-full' : 'flex-1'}`} />
        <button type="button" disabled={vinSearching} onClick={() => void findVin()} className={`shrink-0 rounded px-2.5 text-xs disabled:opacity-60 ${sidebar ? 'h-10 w-full bg-[#0A1F44] font-bold text-white hover:bg-[#0D3E7C]' : 'border border-[#E2E5EA] bg-white font-semibold text-[#182230] hover:border-[#CBD1DA]'}`}>
          {vinSearching ? <LoaderCircle size={14} className="mx-auto animate-spin" /> : 'Aniqlash'}
        </button>
      </div>}
      {action}
    </div>

    {searchError && mode === 'model' && <p role="alert" className="mt-2 flex items-center gap-2 text-xs"><AlertCircle size={14} />Katalog qidirilmadi.<button type="button" onClick={() => setReload((value) => value + 1)} className="underline underline-offset-2">Qayta urinish</button></p>}
    {vinCandidate && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#B7D7C8] bg-[#F0F8F4] p-3 text-sm">
      <span>{vinCandidate.brandName} {vinCandidate.modelName}{vinCandidate.year ? ` · ${vinCandidate.year}` : ''}</span>
      <button type="button" onClick={() => { update(vinCandidate); setVinCandidate(null); }} className="min-h-10 rounded-md bg-[#164E63] px-3 text-xs font-semibold text-white">VIN natijasini tasdiqlash</button>
    </div>}
    {message && <p id={`${id}-vin-status`} role="status" className="mt-1 text-xs leading-5">{message}</p>}
    {car?.modelId && mode === 'model' && <p className="mt-1 text-[11px] text-slate-500">Tanlandi: {car.brandName} {car.modelName}{car.year ? <span className="ml-1 font-mono tabular-nums">· {car.year}</span> : null}</p>}
  </div>;
}
