'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Car, ChevronDown, X } from 'lucide-react';
import { z } from 'zod';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';

interface CatalogGarageBarProps {
  fitOnly: boolean;
  onFitOnlyChange: (value: boolean) => void;
}

const VehicleImageResponse = z.object({ image: z.object({ imageUrl: z.string().url() }).nullable() });

export function CatalogGarageBar({ fitOnly, onFitOnlyChange }: CatalogGarageBarProps) {
  const { selectedCar, garageEntries, selectCar, activateGarageCar } = useCatalog();
  const [open, setOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'model' | 'vin'>('model');
  const [vehicleImage, setVehicleImage] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  useEffect(() => {
    if (!selectedCar?.modelId) { setVehicleImage(''); return; }
    const controller = new AbortController();
    const params = new URLSearchParams({ modelId: selectedCar.modelId });
    if (selectedCar.year) params.set('year', String(selectedCar.year));
    void fetch(`/api/vehicles/images?${params}`, { signal: controller.signal })
      .then(async response => response.ok ? VehicleImageResponse.safeParse(await response.json()) : null)
      .then(result => { if (!controller.signal.aborted) setVehicleImage(result?.success ? result.data.image?.imageUrl || '' : ''); })
      .catch(() => { if (!controller.signal.aborted) setVehicleImage(''); });
    return () => controller.abort();
  }, [selectedCar?.modelId, selectedCar?.year]);

  const openPicker = (mode: 'model' | 'vin') => {
    setPickerMode(mode);
    setOpen(true);
  };

  return <>
    <section aria-label="Mening avtomobilim" className="catalog-garage-bar mx-auto flex min-h-[88px] max-w-[1600px] items-center gap-4 border-b border-[#E4E7EC] bg-white px-3 py-3 sm:px-6">
      <div aria-hidden="true" className="relative grid h-11 w-[88px] shrink-0 place-items-center overflow-hidden rounded-md bg-[#F1F3F5] text-[#586573] md:h-[76px] md:w-[200px]">
        {vehicleImage ? <Image src={vehicleImage} alt="" fill sizes="200px" unoptimized className="object-contain" /> : <Car className="size-8 md:size-14" strokeWidth={1.25} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[#586573]">{selectedCar ? 'Mening avtomobilim' : 'Mos detallarni toping'}</p>
        <div className="mt-1 flex min-w-0 items-center gap-2">
          <button type="button" onClick={() => openPicker('model')} className="line-clamp-2 min-h-10 min-w-0 flex-1 text-left text-xs font-semibold leading-4 text-[#17212B] md:hidden">
            {selectedCar ? `${selectedCar.brandName || ''} ${selectedCar.modelName || ''}${selectedCar.year ? ` · ${selectedCar.year}` : ''}`.trim() : 'Avtomobil tanlanmagan · Tanlash'}
          </button>
          <p className="hidden truncate text-sm font-semibold text-[#17212B] md:block md:text-base">
            {selectedCar ? `${selectedCar.brandName || ''} ${selectedCar.modelName || ''}${selectedCar.year ? ` · ${selectedCar.year}` : ''}`.trim() : 'Avtomobil tanlanmagan'}
          </p>
          <button type="button" onClick={() => openPicker('model')} className="hidden min-h-10 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-semibold text-[#164E63] hover:bg-[#E2EAF0] md:inline-flex">
            {selectedCar ? 'Almashtirish' : 'Tanlash'}<ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
      {garageEntries.length > 1 && <label className="basis-full md:basis-auto">
        <span className="sr-only">Garajdan avtomobil tanlash</span>
        <select aria-label="Garajdan avtomobil tanlash" value={garageEntries.find(item => item.isActive)?.id || ''}
          onChange={event => activateGarageCar(event.target.value)}
          className="min-h-10 w-full rounded-md border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#17212B] md:w-52">
          {garageEntries.map(item => <option key={item.id} value={item.id}>{item.brandName} {item.modelName}{item.year ? ` · ${item.year}` : ''}</option>)}
        </select>
      </label>}
      <button type="button" onClick={() => onFitOnlyChange(!fitOnly)} role="switch" aria-checked={fitOnly} disabled={!selectedCar?.modelId}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-2 text-xs font-semibold text-[#17212B] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3">
        <span aria-hidden="true" className={`relative h-6 w-11 rounded-full transition-colors ${fitOnly ? 'bg-[#164E63]' : 'bg-[#CBD2D9]'}`}><span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${fitOnly ? 'translate-x-5' : 'translate-x-0.5'}`} /></span>
        <span className="hidden sm:inline">Faqat mos detallar</span>
        <span className="sm:hidden">Mos</span>
      </button>
      {!selectedCar && <button type="button" onClick={() => openPicker('vin')} className="hidden min-h-10 shrink-0 rounded-md px-2 text-xs font-semibold text-[#164E63] hover:bg-[#E2EAF0] md:inline-flex">VIN orqali izlash</button>}
    </section>

    <dialog ref={dialog} onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }} aria-labelledby="catalog-vehicle-title" className="marketplace-dialog">
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E4E7EC] pb-3">
        <div><h2 id="catalog-vehicle-title" className="text-lg font-semibold text-[#17212B]">Avtomobil tanlash</h2><p className="mt-1 text-sm text-[#586573]">Modelni tanlang yoki VIN kiriting.</p></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Oynani yopish" className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-[#F7F8FA]"><X size={18} /></button>
      </div>
      {open && <CarSelector garage layout="sidebar" initialCar={selectedCar} initialMode={pickerMode} onSelectCar={car => { selectCar(car); setOpen(false); }} />}
    </dialog>
  </>;
}
