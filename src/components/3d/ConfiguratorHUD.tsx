'use client';

import { ArrowUpRight, CarFront, Check, ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { CarSelector, type SelectedCar } from '@/components/search/CarSelector';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PART_ZONES, type PartZoneId } from '@/lib/part-zones';

interface ConfiguratorHUDProps {
  selectedCar: SelectedCar | null;
  onCarSelect: (car: SelectedCar | null) => void;
  focusZone: PartZoneId | null;
  onZoneFocus: (zone: PartZoneId) => void;
  onZoneSelect: (zone: PartZoneId) => void;
  paintColor: string;
  onPaintChange: (color: string) => void;
  onCreateRequest: () => void;
}

const PAINT_FINISHES = [
  { name: 'Metallik ko‘k', color: '#2957A4' },
  { name: 'Kumush', color: '#B8C3D1' },
  { name: 'Grafit', color: '#343A46' },
  { name: 'Qizil', color: '#A51D2D' },
];

export function ConfiguratorHUD({ selectedCar, onCarSelect, focusZone, onZoneFocus, onZoneSelect, paintColor, onPaintChange, onCreateRequest }: ConfiguratorHUDProps) {
  const [vehicleControlsOpen, setVehicleControlsOpen] = useState(false);

  return <div className="mt-4 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-slate-800 bg-[#0D1625] px-4 py-3">
      <fieldset className="flex flex-wrap items-center gap-3">
        <legend className="sr-only">Kuzov rangini tanlash</legend>
        <span aria-hidden="true" className="text-xs font-semibold text-slate-300">Kuzov rangi</span>
        {PAINT_FINISHES.map(finish => <button key={finish.color} type="button" title={finish.name}
          aria-label={`${finish.name} rangini tanlash`} aria-pressed={paintColor.toLowerCase() === finish.color.toLowerCase()}
          onClick={() => onPaintChange(finish.color)}
          className={`flex h-9 w-9 items-center justify-center rounded border-2 transition-colors ${paintColor.toLowerCase() === finish.color.toLowerCase() ? 'border-blue-400 ring-2 ring-blue-400/20' : 'border-slate-600 hover:border-slate-300'}`}
          style={{ backgroundColor: finish.color }}>
          {paintColor.toLowerCase() === finish.color.toLowerCase() && <Check size={17} strokeWidth={3} className="text-white drop-shadow" aria-hidden="true" />}
        </button>)}
      </fieldset>
      <button type="button" onClick={onCreateRequest} className="inline-flex min-h-10 items-center gap-2 rounded border border-blue-400/30 bg-blue-500/10 px-3 text-xs font-semibold text-blue-200 hover:bg-blue-500/20"><Plus size={16} aria-hidden="true" />Detal so‘rovi qoldirish</button>
    </div>

    <section aria-labelledby="garage-catalog-title" className="rounded-md border border-slate-800 bg-[#0D1625] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 id="garage-catalog-title" className="text-base font-bold">Ehtiyot qismlar katalogi</h2>
        <p className="text-xs text-slate-400">Tanlang — avtomobil shu qismga yaqinlashadi</p>
      </div>
      <nav aria-label="3D garaj ehtiyot qism toifalari" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PART_ZONES.map(zone => <button key={zone.id} type="button" aria-pressed={focusZone === zone.id} onClick={() => onZoneFocus(zone.id)}
          className={`flex min-h-14 items-center gap-2.5 rounded border px-3 py-2 text-left text-xs font-medium transition-colors ${focusZone === zone.id ? 'border-blue-400 bg-blue-500/15 text-white' : 'border-slate-700/70 bg-slate-900/40 text-slate-300 hover:border-blue-400/60 hover:bg-blue-500/10 hover:text-white'}`}>
          <CategoryIcon category={zone.id} className="h-6 w-6 shrink-0 text-blue-400" /><span>{zone.label}</span>
        </button>)}
      </nav>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <p className="text-xs leading-5 text-slate-400">Avtomobil qismiga yaqinlashdi. Tanlangan toifa bo‘yicha e’lonlarni oching.</p>
        <button type="button" onClick={() => onZoneSelect(focusZone || 'all')} className="inline-flex min-h-10 items-center gap-2 rounded border border-blue-400 bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"><ArrowUpRight size={15} />Katalogda ko‘rish</button>
      </div>
    </section>

    <section aria-label="Katalog uchun avtomobil" className="rounded-md border border-slate-800 bg-[#0D1625] p-4">
      <button type="button" aria-expanded={vehicleControlsOpen} aria-controls="garage-car-selector" onClick={() => setVehicleControlsOpen(value => !value)}
        className="flex min-h-10 w-full items-center justify-between gap-3 rounded text-left">
        <span className="flex min-w-0 items-center gap-3">
          <CarFront size={21} className="shrink-0 text-blue-400" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs text-slate-400">Ehtiyot qismlar mosligi uchun</span>
            <span className="block text-sm font-semibold text-white">{selectedCar?.modelName
              ? <>{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year && <span className="ml-1.5 font-mono tabular-nums">{selectedCar.year}</span>}</>
              : 'Avtomobilingizni tanlang'}</span>
          </span>
        </span>
        <ChevronDown size={17} className={`shrink-0 text-slate-400 ${vehicleControlsOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id="garage-car-selector" hidden={!vehicleControlsOpen} className="mt-4 border-t border-slate-800 pt-4">
        {vehicleControlsOpen && <CarSelector garage initialCar={selectedCar} onSelectCar={onCarSelect} />}
        {selectedCar && <button type="button" onClick={() => onCarSelect(null)} className="mt-3 rounded text-xs text-slate-400 underline underline-offset-2 hover:text-white">Avtomobil filtrini tozalash</button>}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-400">Tanlangan avtomobil katalogdagi moslik filtrini belgilaydi. Ekrandagi 3D namuna — Ferrari 458 Italia.</p>
    </section>
  </div>;
}
