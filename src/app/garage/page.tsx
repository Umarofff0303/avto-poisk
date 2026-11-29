'use client';

import Link from 'next/link';
import type { FormEvent } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PartRequestForm } from '@/components/requests/PartRequestForm';
import { catalogZoneHref } from '@/lib/part-zones';

export default function GaragePage() {
  const { selectedCar, selectCar, query, setQuery } = useCatalog();

  function openCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    window.location.assign(`/${params.size ? `?${params.toString()}` : ''}#catalog-results`);
  }

  return <main className="min-h-[calc(100dvh-60px)] bg-[#F4F5F7] px-4 py-6 pb-20 text-slate-900 sm:py-8">
    <div className="mx-auto max-w-5xl">
      <Link href="/" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft size={17} aria-hidden="true" />Katalogga qaytish
      </Link>

      <header className="mb-5 rounded-md border border-slate-200 bg-white p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">AvtoPoisk katalogi</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Avtomobil bo‘yicha ehtiyot qismlar</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Avtomobilni tanlang, kerakli detalni qidiring yoki toifalar orqali mavjud e’lonlarni ko‘ring.</p>
        <form onSubmit={openCatalog} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="garage-search">Detal nomi yoki OEM kodi</label>
          <div className="relative min-w-0 flex-1">
            <Search size={17} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input id="garage-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Detal nomi yoki OEM kodi" className="h-11 w-full rounded border border-slate-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-600" />
          </div>
          <button type="submit" className="h-11 rounded bg-[var(--accent)] px-5 text-sm font-bold text-white hover:bg-[var(--accent-hover)]">Qidirish</button>
        </form>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <section className="rounded-md border border-slate-200 bg-white p-4" aria-labelledby="garage-vehicle-title">
          <h2 id="garage-vehicle-title" className="mb-3 text-sm font-bold">Avtomobil tanlash</h2>
          <CarSelector garage layout="sidebar" initialCar={selectedCar} onSelectCar={selectCar} />
          {selectedCar && <p className="mt-3 border-t border-slate-200 pt-3 text-xs leading-5 text-slate-600">Tanlangan: <strong>{selectedCar.brandName} {selectedCar.modelName}</strong>{selectedCar.year ? ` · ${selectedCar.year}` : ''}</p>}
        </section>

        <section className="rounded-md border border-slate-200 bg-white p-4 sm:p-5" aria-labelledby="garage-category-title">
          <h2 id="garage-category-title" className="text-base font-bold">Avtomobil qismlari xaritasi</h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">Qismni tanlang — katalog shu toifa bo‘yicha darhol filtrlanadi.</p>
          <div className="mt-4 overflow-x-auto rounded border border-slate-200 bg-[#F8F9FB] p-2 sm:p-4">
            <div className="relative mx-auto aspect-[76/31] min-w-[620px] max-w-[760px]">
            <svg viewBox="0 0 760 310" role="img" aria-labelledby="garage-map-title garage-map-description" className="pointer-events-none absolute inset-0 h-full w-full">
              <title id="garage-map-title">Avto ehtiyot qismlari xaritasi</title>
              <desc id="garage-map-description">Dvigatel, xodovoy, tormoz, kuzov va faralar qismlari belgilangan avtomobil chizmasi.</desc>
              <g pointerEvents="none">
              <path d="M66 204 96 169q9-11 31-15l114-12 65-62q18-17 49-17h123q32 0 56 23l48 57 77 14q27 5 43 28l16 24v34h-42q-3-47-48-47t-49 47H277q-4-47-49-47t-49 47H66z" fill="#EEF4FC" stroke="#64748B" strokeWidth="4" strokeLinejoin="round" />
              <path d="m259 140 57-55q12-11 34-11h66v65zm175-66h44q22 0 39 16l42 50H434z" fill="#DBEAFE" stroke="#94A3B8" strokeWidth="3" strokeLinejoin="round" />
              <path d="M382 75v67m-125 2h283M66 204h611" stroke="#94A3B8" strokeWidth="3" />
              <path d="M75 183h27m544 0 20 9" stroke="#3B82F6" strokeWidth="8" strokeLinecap="round" />
              <circle cx="228" cy="232" r="34" fill="#FFFFFF" stroke="#475569" strokeWidth="8" />
              <circle cx="228" cy="232" r="12" fill="#CBD5E1" stroke="#64748B" strokeWidth="3" />
              <circle cx="573" cy="232" r="34" fill="#FFFFFF" stroke="#475569" strokeWidth="8" />
              <circle cx="573" cy="232" r="12" fill="#CBD5E1" stroke="#64748B" strokeWidth="3" />
              <path d="M182 223q-8 9 0 18m369-18q-8 9 0 18" stroke="#F59E0B" strokeWidth="7" strokeLinecap="round" />
              </g>
            </svg>
              {([
                ['engine', 'Dvigatel', '17%', '59%'],
                ['body', 'Kuzov', '51%', '48%'],
                ['electrics', 'Faralar', '88%', '59%'],
                ['chassis', 'Xodovoy', '52%', '78%'],
                ['brakes', 'Tormoz', '75%', '78%'],
              ] as const).map(([zone, label, left, top]) => <Link key={zone} href={catalogZoneHref(zone)} aria-label={`${label} qismlarini ko‘rish`} style={{ left, top }} className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-blue-600 bg-white text-blue-700 shadow-sm transition hover:bg-blue-50">
                  <CategoryIcon category={zone} className="h-5 w-5" />
                </span>
                <span className="whitespace-nowrap rounded border border-blue-100 bg-white/95 px-2 py-1 text-[11px] font-bold text-slate-800 shadow-sm">{label}</span>
              </Link>)}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {([
              ['engine', 'Dvigatel'], ['chassis', 'Xodovoy'], ['brakes', 'Tormoz'], ['body', 'Kuzov'], ['electrics', 'Faralar'],
            ] as const).map(([zone, label]) => <Link key={zone} href={catalogZoneHref(zone)} className="flex min-h-11 items-center gap-2 rounded border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50">
              <CategoryIcon category={zone} className="h-5 w-5 shrink-0 text-blue-700" />{label}
            </Link>)}
          </div>
          <div className="mt-5 rounded-md border border-blue-100 bg-blue-50 p-4">
            <h2 className="text-sm font-bold text-slate-900">Kerakli detal topilmadimi?</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">Sotuvchilarga so‘rov qoldiring. Mos sotuvchilar siz bilan bog‘lanadi.</p>
            <div className="mt-3"><PartRequestForm compact initialQuery={query} initialCar={selectedCar} /></div>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
