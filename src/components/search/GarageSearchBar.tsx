'use client';

import { useState } from 'react';
import { CarFront, Check, Pencil, Search, X } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector, type SelectedCar } from './CarSelector';
import { CatalogSearch } from './CatalogSearch';

export function GarageSearchBar() {
  const { selectedCar, selectCar } = useCatalog();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<SelectedCar | null>(null);

  function save() {
    if (!draft?.modelId) return;
    selectCar(draft);
    setEditing(false);
  }

  return <section aria-label="Avtomobil va detal qidiruvi" className="border-b border-slate-700 bg-[#1D1D1F] text-white">
    <div className="catalog-width grid items-start gap-4 py-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-6 lg:py-5">
      <div className="min-w-0 lg:border-r lg:border-slate-700 lg:pr-6">
        {selectedCar?.modelId && !editing ? <>
          <h2 className="mb-2 flex min-h-7 items-center gap-2 text-sm font-semibold"><CarFront size={17} aria-hidden="true" />Tanlangan avtomobil:</h2>
          <div className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded border border-slate-600 bg-slate-800 px-3 py-1.5">
            <span className="min-w-0 break-words text-sm font-semibold">{selectedCar.brandName} {selectedCar.modelName}
              {selectedCar.year && <span className="ml-1.5 font-mono tabular-nums">{selectedCar.year}</span>}
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => { setDraft(selectedCar); setEditing(true); }}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-white underline-offset-4 hover:underline">
                <Pencil size={12} aria-hidden="true" />Almashtirish
              </button>
              <button type="button" aria-label="Tanlangan avtomobilni olib tashlash" title="Tanlangan avtomobilni olib tashlash"
                onClick={() => { selectCar(null); setDraft(null); }} className="rounded p-1 text-slate-300 hover:bg-slate-600 hover:text-white"><X size={16} /></button>
            </div>
          </div>
        </> : <>
          <CarSelector garage initialCar={draft} onSelectCar={setDraft} action={
            <button type="button" onClick={save} disabled={!draft?.modelId} title="Tanlash" aria-label="Tanlash"
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded border border-slate-500 bg-slate-700 px-2.5 text-xs font-semibold text-white hover:border-slate-300 disabled:cursor-not-allowed disabled:text-slate-300">
              <Check size={16} aria-hidden="true" /><span className="hidden sm:inline">Tanlash</span>
            </button>
          } />
          {editing && <button type="button" onClick={() => setEditing(false)} className="mt-2 rounded text-xs text-slate-300 underline underline-offset-2">Bekor qilish</button>}
        </>}
      </div>
      <div className="min-w-0">
        <h2 className="mb-2 flex min-h-7 items-center gap-2 text-sm font-semibold"><Search size={17} aria-hidden="true" />Ehtiyot qism qidirish</h2>
        <CatalogSearch />
      </div>
    </div>
  </section>;
}
