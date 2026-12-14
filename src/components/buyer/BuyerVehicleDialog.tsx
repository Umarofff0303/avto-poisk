'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { Button } from '@/components/ui/Button';

export function BuyerVehicleDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { selectedCar, selectCar } = useCatalog();
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.showModal();
    return () => {
      if (previous instanceof HTMLElement && previous !== document.body && previous !== document.documentElement) previous.focus();
    };
  }, []);
  return <dialog ref={dialog} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="vehicle-title" className="marketplace-dialog">
    <div className="mb-6 flex items-center justify-between gap-4"><h2 id="vehicle-title" className="text-xl font-semibold">Avtomobil tanlash</h2><Button variant="ghost" onClick={onClose} aria-label="Yopish" className="size-11 p-0"><X size={20} /></Button></div>
    <CarSelector initialCar={selectedCar} onSelectCar={selectCar} />
    <div className="mt-6 flex flex-wrap justify-between gap-3"><Button variant="secondary" onClick={() => selectCar(null)}>Tozalash</Button><Button onClick={onClose}>Tanlash</Button></div>
  </dialog>;
}
