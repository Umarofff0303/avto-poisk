'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestForm } from './PartRequestForm';

export function PartRequestModal({ isOpen, onClose, initialQuery = '', initialCar = null }: { isOpen: boolean; onClose: () => void; initialQuery?: string; initialCar?: SelectedCar | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (isOpen) dialog.current?.showModal(); else dialog.current?.close(); }, [isOpen]);
  return <dialog ref={dialog} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="request-dialog-title" className="m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-xl overflow-y-auto rounded border border-gray-300 bg-white p-5 text-gray-900 backdrop:bg-slate-950/60">
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-gray-200 pb-3"><div><h2 id="request-dialog-title" className="text-lg font-semibold">So‘rov qoldirish</h2><p className="mt-1 text-xs text-gray-500">Mos sotuvchilardan narx va mavjudlik haqida taklif oling.</p></div><button type="button" onClick={onClose} aria-label="Yopish" className="rounded p-2 hover:bg-gray-100"><X size={18} /></button></div>
    {isOpen && <PartRequestForm initialQuery={initialQuery} initialCar={initialCar} onSuccess={onClose} />}
  </dialog>;
}
