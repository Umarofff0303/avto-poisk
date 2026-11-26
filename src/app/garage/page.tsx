'use client';

import Link from 'next/link';
import type { FormEvent } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PartRequestForm } from '@/components/requests/PartRequestForm';
import { PART_ZONES, catalogZoneHref } from '@/lib/part-zones';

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
          <h2 id="garage-category-title" className="mb-3 text-base font-bold">Ehtiyot qism toifalari</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PART_ZONES.filter(zone => zone.id !== 'oil_filters').map(zone => <Link key={zone.id} href={catalogZoneHref(zone.id)} className="flex min-h-12 items-center gap-3 rounded border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50">
              <CategoryIcon category={zone.id} className="h-6 w-6 shrink-0" />{zone.label}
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
