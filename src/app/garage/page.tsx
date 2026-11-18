'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Cuboid, LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { ConfiguratorHUD } from '@/components/3d/ConfiguratorHUD';
import { useCatalog } from '@/context/CatalogContext';
import { catalogZoneHref, type PartZoneId } from '@/lib/part-zones';
import { triggerHaptic } from '@/lib/tma-haptic';

const SpatialConfigurator = dynamic(
  () => import('@/components/3d/SpatialConfigurator').then(module => module.SpatialConfigurator),
  {
    ssr: false,
    loading: () => <div role="status" className="grid min-h-[360px] place-items-center rounded-md border border-slate-800 bg-[#080E19] text-slate-300 sm:min-h-[480px]">
      <span className="flex items-center gap-3 text-sm"><LoaderCircle size={22} className="animate-spin text-blue-400 motion-reduce:animate-none" aria-hidden="true" />3D garaj tayyorlanmoqda…</span>
    </div>,
  },
);

export default function GaragePage() {
  const router = useRouter();
  const { selectedCar, selectCar, setQuery, openRequest } = useCatalog();
  const [paintColor, setPaintColor] = useState('#2957A4');

  function openZone(zone: PartZoneId) {
    setQuery('');
    triggerHaptic('selection');
    router.push(catalogZoneHref(zone));
  }

  return <div className="min-h-[calc(100dvh-60px)] bg-[#080E19] px-4 py-5 pb-24 text-white sm:py-7 sm:pb-24">
    <div className="mx-auto max-w-[1440px]">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 rounded text-sm text-slate-300 hover:text-white"><ArrowLeft size={17} aria-hidden="true" />Katalogga qaytish</Link>
        <span className="inline-flex items-center gap-2 rounded border border-blue-400/20 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-200"><Cuboid size={15} aria-hidden="true" />AvtoPoisk 3D garaj</span>
      </div>
      <header className="mb-5">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-400">Avtomobilni yaqindan ko‘ring</p>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Ferrari <span className="font-mono tabular-nums">458</span> Italia</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Mashinaning qismini yoki belgilangan nuqtani bosing — tegishli ehtiyot qismlar katalogi ochiladi.</p>
      </header>

      <SpatialConfigurator paintColor={paintColor} onZoneSelect={openZone} />

      <ConfiguratorHUD paintColor={paintColor} onPaintChange={setPaintColor} selectedCar={selectedCar}
        onCarSelect={selectCar} onZoneSelect={openZone} onCreateRequest={openRequest} />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">
        <p>3D namuna: Ferrari 458 Italia · <a href="https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6" target="_blank" rel="noopener noreferrer" className="rounded text-slate-400 underline underline-offset-2 hover:text-white">vicent091036</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="rounded text-slate-400 underline underline-offset-2 hover:text-white">CC BY 4.0</a></p>
        <a href="/models/ferrari-458/README.md" target="_blank" rel="noopener noreferrer" className="rounded text-slate-400 underline underline-offset-2 hover:text-white">Model manbasi va moslashtirishlar</a>
      </div>
    </div>
  </div>;
}
