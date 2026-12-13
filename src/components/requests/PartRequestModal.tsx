'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestForm } from './PartRequestForm';

export function PartRequestModal({ isOpen, onClose, initialQuery = '', initialCar = null }: { isOpen: boolean; onClose: () => void; initialQuery?: string; initialCar?: SelectedCar | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);

  return <dialog ref={dialog} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="request-dialog-title" className="m-auto max-h-[92dvh] w-[calc(100%-24px)] max-w-2xl overflow-y-auto rounded border border-[#E2E5EA] bg-white p-4 text-[#182230] backdrop:bg-[#182230]/40 sm:p-5">
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#E2E5EA] pb-3">
      <div><h2 id="request-dialog-title" className="text-lg font-semibold">Detal so‘rovi</h2><p className="mt-1 text-sm text-[#667085]">Mos sotuvchilardan taklif oling.</p></div>
      <button type="button" onClick={onClose} aria-label="Yopish" className="grid size-9 shrink-0 place-items-center rounded hover:bg-[#F0F2F5]"><X size={18} /></button>
    </div>
    {isOpen && <PartRequestForm initialQuery={initialQuery} initialCar={initialCar} onSuccess={onClose} />}
  </dialog>;
}
