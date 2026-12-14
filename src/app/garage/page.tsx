'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Search, Send, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PART_ZONES } from '@/lib/part-zones';

const categories = PART_ZONES.filter(zone => zone.id !== 'all');

export default function GaragePage() {
  const { selectedCar, garageEntries, selectCar, activateGarageCar, removeGarageCar, query, setQuery, openRequest } = useCatalog();
  const router = useRouter();

  function openCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    router.push(`/catalog${params.size ? `?${params.toString()}` : ''}`);
  }

  return <main className="mx-auto min-h-[60vh] max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
    <Link href="/" className="mb-4 inline-flex h-9 items-center gap-2 text-sm font-medium text-[#667085] hover:text-[#182230]"><ArrowLeft size={16} />Bosh sahifa</Link>
    <header className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight text-[#182230] sm:text-[28px]">Avtomobil bo‘yicha qidirish</h1>
      <p className="mt-1 text-sm text-[#667085]">Modelni tanlang yoki VIN kodini kiriting.</p>
    </header>

    <section aria-labelledby="vehicle-search-title" className="rounded border border-[#E2E5EA] bg-white p-4 sm:p-5">
      <h2 id="vehicle-search-title" className="mb-3 text-sm font-semibold text-[#182230]">Avtomobil tanlash</h2>
      <CarSelector garage layout="sidebar" initialCar={selectedCar} onSelectCar={selectCar} />
      {selectedCar?.modelId && <p className="mt-3 border-t border-[#E2E5EA] pt-3 text-sm text-[#667085]">Tanlandi: <strong className="font-medium text-[#182230]">{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year ? ` · ${selectedCar.year}` : ''}</strong></p>}
      {garageEntries.length > 0 && <ul aria-label="Mening avtomobillarim" className="mt-4 divide-y divide-[#E4E7EC] rounded-md border border-[#E4E7EC]">
        {garageEntries.map(vehicle => <li key={vehicle.id} className="flex items-center justify-between gap-3 p-3">
          <span className="min-w-0 truncate text-sm font-medium text-[#17212B]">{vehicle.brandName} {vehicle.modelName}{vehicle.year ? ` · ${vehicle.year}` : ''}</span>
          <div className="flex shrink-0 items-center gap-1">
            {!vehicle.isActive && <button type="button" onClick={() => activateGarageCar(vehicle.id)} className="inline-flex min-h-10 items-center gap-1 rounded px-2 text-xs font-semibold text-[#164E63] hover:bg-[#E2EAF0]"><Check size={15} />Tanlash</button>}
            <button type="button" aria-label={`${vehicle.modelName} ni garajdan olib tashlash`} onClick={() => removeGarageCar(vehicle.id)} className="grid size-10 place-items-center rounded text-[#667085] hover:bg-red-50 hover:text-red-700"><Trash2 size={15} /></button>
          </div>
        </li>)}
      </ul>}
      <form onSubmit={openCatalog} className="mt-4 flex flex-col gap-2 border-t border-[#E2E5EA] pt-4 sm:flex-row">
        <label htmlFor="garage-search" className="sr-only">Detal nomi yoki OEM kodi</label>
        <div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" /><input id="garage-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Detal nomi yoki OEM kodi" className="h-10 w-full rounded border border-[#E2E5EA] bg-white pl-9 pr-3 text-sm text-[#182230] placeholder:text-[#667085]" /></div>
        <button type="submit" className="h-10 rounded bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#0D3E7C]">Natijalarni ko‘rish</button>
      </form>
    </section>

    <section aria-labelledby="garage-categories-title" className="mt-7">
      <h2 id="garage-categories-title" className="mb-3 text-lg font-semibold text-[#182230]">Ehtiyot qismlar</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map(category => <Link key={category.id} href={`/catalog?zone=${category.id}${selectedCar?.modelId ? `&modelId=${encodeURIComponent(selectedCar.modelId)}` : ''}${selectedCar?.year ? `&year=${selectedCar.year}` : ''}`} className="flex min-h-14 items-center gap-2 rounded border border-[#E2E5EA] bg-white px-3 py-2 text-sm font-medium text-[#182230] hover:bg-[#F0F2F5]"><CategoryIcon category={category.id} className="size-5 shrink-0 text-[#0A1F44]" />{category.label}</Link>)}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E5EA] pt-4">
        <div><h3 className="text-sm font-semibold text-[#182230]">Detal topilmadimi?</h3><p className="mt-0.5 text-sm text-[#667085]">Sotuvchilarga so‘rov yuboring.</p></div>
        <button type="button" onClick={openRequest} className="inline-flex h-9 items-center gap-2 rounded border border-[#E2E5EA] bg-white px-3 text-sm font-semibold text-[#182230] hover:bg-[#F0F2F5]"><Send size={15} />So‘rov yuborish</button>
      </div>
    </section>
  </main>;
}
