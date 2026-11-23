'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Info, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { CarSelector } from '@/components/search/CarSelector';
import { ConfiguratorHUD } from '@/components/3d/ConfiguratorHUD';
import { useCatalog } from '@/context/CatalogContext';
import { catalogZoneHref, type PartZoneId } from '@/lib/part-zones';

const SpatialConfigurator = dynamic(
  () => import('@/components/3d/SpatialConfigurator').then(module => module.SpatialConfigurator),
  { ssr: false, loading: () => <div role="status" className="grid h-[420px] place-items-center rounded-md border border-slate-800 bg-[#080f1d] text-sm text-slate-300 sm:h-[540px]">3D garaj tayyorlanmoqda…</div> },
);

const CarConceptViewer = dynamic(
  () => import('@/components/3d/CarConceptViewer').then(module => module.CarConceptViewer),
  { ssr: false, loading: () => <div role="status" className="grid h-[420px] place-items-center rounded-md border border-slate-800 bg-[#080f1d] text-sm text-slate-300 sm:h-[540px]">3D model yuklanmoqda…</div> },
);

export default function GaragePage() {
  const router = useRouter();
  const { selectedCar, selectCar, setQuery, openRequest } = useCatalog();
  const [activeModel, setActiveModel] = useState<'concept' | 'ferrari'>('concept');
  const [focusZone, setFocusZone] = useState<PartZoneId | null>(null);
  const [paintColor, setPaintColor] = useState('#2957A4');

  function openZone(zone: PartZoneId) {
    setQuery('');
    router.push(catalogZoneHref(zone));
  }

  return <main className="min-h-[calc(100dvh-60px)] bg-[#070d18] px-4 py-5 pb-24 text-white sm:py-7">
    <div className="mx-auto max-w-6xl">
      <Link href="/" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-300 hover:text-white">
        <ArrowLeft size={17} aria-hidden="true" />Katalogga qaytish
      </Link>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.15em] text-blue-300">AvtoPoisk · Interaktiv 3D</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Avtomobil qismlarini ko‘ring</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Mashina atrofida aylantiring, detallarni bosing, eshik va kapot animatsiyalarini ishlatib ko‘ring.</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setActiveModel('concept')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeModel === 'concept' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            GT Concept 3D (Animatsiyali)
          </button>
          <button
            type="button"
            onClick={() => setActiveModel('ferrari')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeModel === 'ferrari' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Ferrari 458 Italia
          </button>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        {activeModel === 'concept' ? (
          <CarConceptViewer height="560px" showControls={true} />
        ) : (
          <SpatialConfigurator paintColor={paintColor} focusZone={focusZone} onZoneFocus={setFocusZone} onFocusReset={() => setFocusZone(null)} />
        )}
        <aside className="space-y-4">
          <section className="rounded-md border border-slate-800 bg-[#0D1625] p-4">
            <h2 className="mb-3 text-sm font-semibold">Katalog uchun avtomobil</h2>
            <CarSelector layout="sidebar" initialCar={selectedCar} onSelectCar={selectCar} />
            {selectedCar?.modelName && <p role="status" className="mt-3 text-xs leading-5 text-slate-300">Moslik filtri: {selectedCar.brandName} {selectedCar.modelName}{selectedCar.year ? ` · ${selectedCar.year}` : ''}</p>}
            <p className="mt-3 flex gap-2 border-t border-slate-800 pt-3 text-xs leading-5 text-slate-400"><Info size={15} className="mt-0.5 shrink-0 text-blue-300" />Tanlangan avtomobil katalog e’lonlarini filtrlaydi. 3D model hozir Ferrari 458 Italia namunasidir.</p>
          </section>
          <section className="rounded-md border border-blue-400/20 bg-blue-500/5 p-4">
            <h2 className="text-sm font-semibold">Kerakli detal topilmadimi?</h2>
            <p className="mt-1 text-xs leading-5 text-slate-300">Sotuvchilarga so‘rov qoldiring — mos sotuvchilarga yuboramiz.</p>
            <button type="button" onClick={openRequest} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded border border-blue-500 bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-500"><MapPin size={14} />Detal so‘rash</button>
          </section>
          <p className="flex gap-2 text-[11px] leading-5 text-slate-400"><ShieldCheck size={14} className="mt-0.5 shrink-0" />GLB model AvtoPoisk serveridan yuklanadi. Aylantirish va kattalashtirish qurilmangizda ishlaydi.</p>
        </aside>
      </section>

      <ConfiguratorHUD selectedCar={selectedCar} onCarSelect={selectCar} focusZone={focusZone} onZoneFocus={setFocusZone}
        onZoneSelect={openZone} paintColor={paintColor} onPaintChange={setPaintColor} onCreateRequest={openRequest} />
    </div>
  </main>;
}
