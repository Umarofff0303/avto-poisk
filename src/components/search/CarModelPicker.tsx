'use client';

import { useEffect, useId, useState } from 'react';
import { Check, LoaderCircle, Plus, Search, X } from 'lucide-react';

export interface CarModelOption {
  id: string;
  brandId: string;
  name: string;
  slug: string;
  years: number[];
  vinPrefixes: string[];
  brand: { id: string; name: string; slug: string };
}

interface CarBrandOption {
  id: string;
  name: string;
  slug: string;
}

interface CarModelPickerProps {
  selectedModels: CarModelOption[];
  onChange: (models: CarModelOption[]) => void;
  multiple?: boolean;
  allowCreate?: boolean;
  label?: string;
  hint?: string;
  compact?: boolean;
}

export function CarModelPicker({
  selectedModels,
  onChange,
  multiple = true,
  allowCreate = true,
  label = 'Avtomobil modeli',
  hint = 'Brend yoki model nomini yozib qidiring. Ro‘yxatda bo‘lmasa, bazaga qo‘shing.',
  compact = false,
}: CarModelPickerProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CarModelOption[]>([]);
  const [brands, setBrands] = useState<CarBrandOption[]>([]);
  const [brandId, setBrandId] = useState('');
  const [newName, setNewName] = useState('');
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [brandsLoading, setBrandsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const value = query.trim();
    setError('');
    setMessage('');
    if (value.length < 3) {
      setResults([]);
      setSearching(false);
      return () => controller.abort();
    }

    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cars/search?q=${encodeURIComponent(value)}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Model qidiruvi muvaffaqiyatsiz.');
        if (!controller.signal.aborted) setResults(Array.isArray(data.items) ? data.items : []);
      } catch (failure) {
        if (!controller.signal.aborted) {
          setResults([]);
          setError(failure instanceof Error ? failure.message : 'Model qidiruvida xatolik.');
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    if (!allowCreate || brands.length > 0) return;
    const controller = new AbortController();
    setBrandsLoading(true);
    fetch('/api/cars/search?brands=1', { signal: controller.signal, cache: 'force-cache' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Brendlar ro‘yxatini yuklab bo‘lmadi.');
        const data = await response.json();
        if (!controller.signal.aborted) setBrands(Array.isArray(data.items) ? data.items : []);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Brendlar yuklanmadi.');
      })
      .finally(() => { if (!controller.signal.aborted) setBrandsLoading(false); });
    return () => controller.abort();
  }, [allowCreate, brands.length]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const exactResultExists = results.some((item) =>
    `${item.brand.name} ${item.name}`.toLocaleLowerCase() === normalizedQuery || item.name.toLocaleLowerCase() === normalizedQuery
  );

  function addModel(model: CarModelOption) {
    if (multiple) {
      if (!selectedModels.some((item) => item.id === model.id)) onChange([...selectedModels, model]);
    } else {
      onChange([model]);
    }
    setQuery('');
    setResults([]);
    setError('');
  }

  function removeModel(id: string) {
    onChange(selectedModels.filter((item) => item.id !== id));
  }

  async function createModel() {
    const name = newName.trim().replace(/\s+/g, ' ');
    if (!brandId) { setError('Avval model brendini tanlang.'); return; }
    if (name.length < 2) { setError('Model nomini kamida 2 ta belgi bilan kiriting.'); return; }
    setCreating(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/cars/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandId, name }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Modelni bazaga qo‘shib bo‘lmadi.');
      addModel(data.item as CarModelOption);
      setBrandId('');
      setNewName('');
      setMessage(data.created ? 'Yangi model avtomobil katalogiga qo‘shildi.' : 'Bu model katalogda bor edi va tanlandi.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Modelni qo‘shib bo‘lmadi.');
    } finally {
      setCreating(false);
    }
  }

  return <div className="min-w-0">
    <label className="mb-1 block text-xs font-bold text-slate-700">{label}</label>
    {hint && <p className="mb-2 text-[11px] leading-4 text-slate-500">{hint}</p>}

    <div className={`relative ${compact ? '' : 'space-y-2'}`}>
      <div className="flex h-11 items-center gap-2 rounded-md border border-[var(--border)] bg-white px-3 focus-within:border-[var(--accent)]">
        {searching ? <LoaderCircle size={16} className="shrink-0 animate-spin text-slate-400" /> : <Search size={16} className="shrink-0 text-slate-400" />}
        <input
          value={query}
          onChange={(event) => { setQuery(event.target.value); setNewName(event.target.value); setError(''); setMessage(''); }}
          placeholder="Masalan: Cobalt, BYD Yuan Up, Kia Sonet"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-label="Brend yoki avtomobil modelini qidirish"
          aria-expanded={results.length > 0}
          aria-controls={`${id}-results`}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-[var(--foreground)] outline-none placeholder:text-slate-400"
        />
        {query && <button type="button" onClick={() => { setQuery(''); setResults([]); setError(''); }} aria-label="Qidiruvni tozalash" className="grid h-7 w-7 shrink-0 place-items-center rounded text-slate-500 hover:bg-slate-100"><X size={14} /></button>}
      </div>

      {searching || results.length > 0 || (query.trim().length > 0 && query.trim().length < 3) ? <div className="mt-1 overflow-hidden rounded border border-[var(--border)] bg-white shadow-md">
        {searching ? <p role="status" className="p-3 text-xs text-slate-500">Modellar qidirilmoqda…</p>
          : results.length > 0 ? <ul id={`${id}-results`} role="listbox" className="max-h-56 overflow-auto py-1">
            {results.map((model) => <li key={model.id} role="option" aria-selected={selectedModels.some((item) => item.id === model.id)}>
              <button type="button" onClick={() => addModel(model)} className="flex min-h-10 w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-[var(--accent-soft)]">
                <span className="min-w-0 truncate text-[var(--foreground)]"><span className="text-slate-500">{model.brand.name}</span><span className="mx-1 text-slate-400">/</span><strong>{model.name}</strong></span>
                {selectedModels.some((item) => item.id === model.id) ? <Check size={14} className="shrink-0 text-emerald-600" /> : <Plus size={14} className="shrink-0 text-[var(--accent)]" />}
              </button>
            </li>)}
          </ul> : <p className="p-3 text-xs text-slate-500">Kamida 3 ta harf kiriting.</p>}
      </div> : null}

      {allowCreate && query.trim().length >= 2 && !searching && !exactResultExists && <div className="mt-2 rounded-md border border-dashed border-blue-200 bg-[var(--accent-soft)] p-3">
        <p className="mb-2 text-xs font-semibold text-slate-800">Model topilmadimi? Uni avtomobil katalogiga qo‘shing.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <select aria-label="Yangi model brendi" value={brandId} onChange={(event) => setBrandId(event.target.value)} disabled={brandsLoading || brands.length === 0}
            className="h-10 min-w-0 rounded border border-[var(--border)] bg-white px-2 text-xs text-slate-800 disabled:opacity-60">
            <option value="">Brend tanlang</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </select>
          <input aria-label="Yangi model nomi" value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={80} placeholder="Model nomi"
            className="h-10 min-w-0 rounded border border-[var(--border)] bg-white px-3 text-xs text-slate-800" />
          <button type="button" onClick={() => void createModel()} disabled={creating || !brandId || newName.trim().length < 2}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50">
            {creating ? <LoaderCircle size={14} className="animate-spin" /> : <Plus size={14} />} Qo‘shish
          </button>
        </div>
      </div>}
    </div>

    {selectedModels.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Tanlangan avtomobil modellari">
      {selectedModels.map((model) => <span key={model.id} className="inline-flex max-w-full items-center gap-1 rounded border border-blue-200 bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-hover)]">
        <span className="truncate">{model.brand.name} {model.name}</span>
        <button type="button" onClick={() => removeModel(model.id)} aria-label={`${model.brand.name} ${model.name} modelini olib tashlash`} className="grid h-4 w-4 shrink-0 place-items-center rounded hover:bg-blue-100"><X size={11} /></button>
      </span>)}
    </div>}
    {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}
    {message && <p role="status" className="mt-2 text-xs text-emerald-700">{message}</p>}
  </div>;
}
