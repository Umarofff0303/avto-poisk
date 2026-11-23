'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CarFront, ChevronDown, LoaderCircle } from 'lucide-react';
import { z } from 'zod';
import { decodeVin } from '@/lib/vin-decoder';

const modelSchema = z.object({
  id: z.string(), brandId: z.string(), name: z.string(), slug: z.string(),
  years: z.array(z.number()).default([]), vinPrefixes: z.array(z.string()).default([]),
});
const catalogSchema = z.array(z.object({
  id: z.string(), name: z.string(), slug: z.string(), models: z.array(modelSchema),
}));
export type CarBrandItem = z.infer<typeof catalogSchema>[number];
export type CarModelItem = z.infer<typeof modelSchema>;
export interface SelectedCar {
  brandId?: string; brandName?: string; modelId?: string; modelName?: string; year?: number; vin?: string;
}

interface CarSelectorProps {
  onSelectCar: (car: SelectedCar | null) => void;
  initialCar?: SelectedCar | null;
  className?: string;
  garage?: boolean;
  layout?: 'row' | 'sidebar';
  action?: ReactNode;
}

type Mode = 'model' | 'vin';
const modes: Mode[] = ['model', 'vin'];
const fieldClass = 'h-11 w-full min-w-0 appearance-none rounded border border-[#E5E5EA] bg-white pl-2.5 pr-6 text-sm text-slate-900 hover:border-[#D1D1D6] disabled:cursor-not-allowed disabled:bg-white disabled:text-slate-500';

function VehicleField({ label, children, showLabel = false }: { label: string; children: ReactNode; showLabel?: boolean }) {
  return <label className="min-w-0">
    <span className={showLabel ? 'mb-1 block text-xs font-medium' : 'sr-only'}>{label}</span>
    <span className="relative block">
      {children}<ChevronDown aria-hidden="true" size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500" />
    </span>
  </label>;
}

export function CarSelector({ onSelectCar, initialCar = null, className = '', garage = false, layout = 'row', action }: CarSelectorProps) {
  const id = useId();
  const sidebar = layout === 'sidebar';
  const lastEmitted = useRef(initialCar);
  const [car, setCar] = useState<SelectedCar | null>(initialCar);
  const [catalog, setCatalog] = useState<CarBrandItem[]>([]);
  const [mode, setMode] = useState<Mode>('model');
  const [vin, setVin] = useState(initialCar?.vin || '');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [catalogReady, setCatalogReady] = useState(false);
  const [error, setError] = useState(false);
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
    setMessage('');
  }, [initialCar]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setCatalogReady(false);
    setError(false);
    async function loadCatalog() {
      try {
        const response = await fetch('/api/cars/catalog', { signal: controller.signal });
        if (!response.ok) throw new Error('catalog');
        const brands = catalogSchema.parse(await response.json());
        if (!controller.signal.aborted) { setCatalog(brands); setCatalogReady(true); }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadCatalog();
    return () => controller.abort();
  }, [reload]);

  const brand = catalog.find(item => item.id === car?.brandId);
  const models = brand?.models || [];
  const model = models.find(item => item.id === car?.modelId);
  const years = [...(model?.years || [])].sort((a, b) => b - a);

  function update(value: SelectedCar | null) {
    lastEmitted.current = value;
    setCar(value);
    onSelectCar(value);
  }

  function findVin() {
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
      setMessage('VIN 17 ta harf va raqamdan iborat bo‘lishi kerak.');
      return;
    }
    const parsed = decodeVin(vin);
    const candidates = catalog.flatMap(brand => brand.models.map(model => ({ brand, model })));
    const fromDecoder = candidates.find(({ brand, model }) =>
      brand.slug === parsed.brandId && (model.slug === parsed.modelId ||
        model.name.toLowerCase().split(' / ')[0] === parsed.modelName?.toLowerCase().split(' / ')[0]));
    const prefixes = candidates.map(candidate => ({
      ...candidate,
      length: Math.max(0, ...candidate.model.vinPrefixes.filter(prefix => vin.startsWith(prefix)).map(prefix => prefix.length)),
    })).filter(candidate => candidate.length > 0).sort((a, b) => b.length - a.length);
    // A shared manufacturer prefix identifies no single catalog model.
    const match = fromDecoder || (prefixes[0]?.length !== prefixes[1]?.length ? prefixes[0] : undefined);
    if (!match) { setMessage('Model aniqlanmadi. Brend va modelni qo‘lda tanlang.'); return; }
    update({ brandId: match.brand.id, brandName: match.brand.name, modelId: match.model.id, modelName: match.model.name, year: parsed.year, vin });
    setMessage('');
  }

  return <div className={`min-w-0 ${sidebar && garage ? 'rounded-md bg-[#1D1D1F] p-3 text-white' : ''} ${className}`}>
    <div className={`flex min-h-6 flex-wrap items-center justify-between gap-x-2 ${sidebar ? 'mb-3 gap-y-3' : 'mb-2 gap-y-1'}`}>
      {garage && <h2 className="flex items-center gap-2 text-sm font-semibold"><CarFront size={17} aria-hidden="true" />Avtomobil tanlash</h2>}
      <div role="tablist" aria-label="Avtomobilni tanlash usuli" className={`inline-flex items-center gap-0.5 rounded p-0.5 ${garage ? 'bg-slate-800' : 'bg-slate-100'}`}>
        {modes.map(tab => <button key={tab} type="button" id={`${id}-${tab}`} role="tab"
          aria-selected={mode === tab} aria-controls={`${id}-panel`} tabIndex={mode === tab ? 0 : -1}
          onClick={() => { setMode(tab); setMessage(''); }}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'model' : event.key === 'End' ? 'vin' : mode === 'model' ? 'vin' : 'model';
            setMode(next);
            setMessage('');
            document.getElementById(`${id}-${next}`)?.focus();
          }}
          className={`rounded px-2 py-1 text-[11px] font-semibold leading-4 ${mode === tab
            ? garage ? 'bg-slate-600 text-white' : 'bg-white text-slate-900'
            : garage ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}>
          {tab === 'model' ? 'Model' : <span>VIN kod <span className="font-mono tabular-nums">(XWB...)</span></span>}
        </button>)}
      </div>
      {loading && !garage && <LoaderCircle aria-label="Katalog yuklanmoqda" size={14} className="animate-spin" />}
    </div>
    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${mode}`} className={`flex items-start ${sidebar ? 'flex-col gap-3' : 'gap-1.5 sm:gap-2'}`}>
      {mode === 'model' ? <div className={`grid min-w-0 ${sidebar ? 'w-full grid-cols-1 gap-3' : 'flex-1 grid-cols-[1fr_1fr_.75fr] gap-1.5 sm:gap-2'}`}>
        <VehicleField label="Brend" showLabel={sidebar}><select aria-label="Brend" className={fieldClass} disabled={!catalogReady || error} value={car?.brandId || ''}
          onChange={event => { const choice = catalog.find(item => item.id === event.target.value); update(choice ? { brandId: choice.id, brandName: choice.name } : null); }}>
          <option value="">Brend</option>{catalog.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></VehicleField>
        <VehicleField label="Model" showLabel={sidebar}><select aria-label="Model" className={fieldClass} disabled={!brand || !catalogReady || error} value={car?.modelId || ''}
          onChange={event => { const choice = models.find(item => item.id === event.target.value); update({ brandId: brand?.id, brandName: brand?.name, modelId: choice?.id, modelName: choice?.name }); }}>
          <option value="">Model</option>{models.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></VehicleField>
        <VehicleField label="Yil" showLabel={sidebar}><select aria-label="Yil" className={`${fieldClass} font-mono tabular-nums`} disabled={!model || !catalogReady || error} value={car?.year || ''}
          onChange={event => update({ ...car, year: event.target.value ? Number(event.target.value) : undefined })}>
          <option value="">Yil</option>{car?.year && !years.includes(car.year) && <option value={car.year}>{car.year}</option>}
          {years.map(year => <option value={year} key={year}>{year}</option>)}
        </select></VehicleField>
      </div> : <div className={`flex min-w-0 ${sidebar ? 'w-full flex-col gap-2' : 'flex-1 gap-1.5 sm:gap-2'}`}>
        <input aria-label="VIN kodi" aria-describedby={message ? `${id}-vin-status` : undefined} value={vin} maxLength={17}
          autoCapitalize="characters" autoComplete="off" spellCheck={false}
          onChange={event => { setVin(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMessage(''); if (car) update(null); }}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (!loading && !error) findVin(); } }}
          placeholder="XWB… (17 belgi)" className={`h-11 min-w-0 rounded border border-[#E5E5EA] bg-white px-3 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-500 ${sidebar ? 'w-full' : 'flex-1'}`} />
        <button type="button" disabled={loading || error} onClick={findVin} className={`shrink-0 rounded px-2.5 text-xs disabled:opacity-60 ${sidebar ? 'h-10 w-full bg-primary font-bold text-white hover:bg-[#0062CC]' : 'border border-[#E5E5EA] bg-white font-semibold text-slate-900 hover:border-[#D1D1D6]'}`}>Aniqlash</button>
      </div>}
      {action}
    </div>
    {error && <p role="alert" className="mt-2 flex items-center gap-2 text-xs"><AlertCircle size={14} />Katalog yuklanmadi.
      <button type="button" onClick={() => setReload(value => value + 1)} className="underline underline-offset-2">Qayta urinish</button></p>}
    {mode === 'vin' && <p id={`${id}-vin-status`} role="status" className="mt-1 empty:hidden text-xs leading-5">
      {message || (car?.vin && <>{car.brandName} {car.modelName} {car.year && <span className="font-mono tabular-nums">{car.year}</span>} · Modelni tekshirib tasdiqlang.</>)}
    </p>}
  </div>;
}
