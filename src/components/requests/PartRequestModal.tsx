'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestForm } from './PartRequestForm';

export function PartRequestModal({ isOpen, onClose, initialQuery = '', initialCar = null, initialImages = [] }: { isOpen: boolean; onClose: () => void; initialQuery?: string; initialCar?: SelectedCar | null; initialImages?: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
    return () => {
      if (previous instanceof HTMLElement && previous !== document.body && previous !== document.documentElement) previous.focus();
    };
  }, [isOpen]);

  return <dialog ref={dialog} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="request-dialog-title" className="marketplace-dialog">
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E2E5EA] pb-3">
      <div><h2 id="request-dialog-title" className="text-lg font-semibold">Detal so‘rovi</h2><p className="mt-1 text-sm text-[#667085]">Mos sotuvchilardan taklif oling.</p></div>
      <button type="button" onClick={onClose} aria-label="Yopish" className="grid size-11 shrink-0 place-items-center rounded hover:bg-[#F0F2F5]"><X size={18} /></button>
    </div>
    {isOpen && <PartRequestForm initialQuery={initialQuery} initialCar={initialCar} initialImages={initialImages} onSuccess={onClose} />}
  </dialog>;
}
