'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestForm } from './PartRequestForm';

export function PartRequestModal({ isOpen, onClose, initialQuery = '', initialCar = null }: { isOpen: boolean; onClose: () => void; initialQuery?: string; initialCar?: SelectedCar | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (isOpen) dialog.current?.showModal(); else dialog.current?.close(); }, [isOpen]);
  return <dialog ref={dialog} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="request-dialog-title" className="m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-5xl overflow-y-auto rounded border border-gray-300 bg-white p-5 text-gray-900 backdrop:bg-slate-950/60 sm:p-6">
    <div className="mb-4 flex items-start justify-between gap-3 border-b border-gray-200 pb-3"><div><h2 id="request-dialog-title" className="text-lg font-semibold">So‘rov qoldirish</h2><p className="mt-1 text-xs text-gray-500">Mos sotuvchilardan narx va mavjudlik haqida taklif oling.</p></div><button type="button" onClick={onClose} aria-label="Yopish" className="rounded p-2 hover:bg-gray-100"><X size={18} /></button></div>
    {isOpen && <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.8fr)]"><div><PartRequestForm initialQuery={initialQuery} initialCar={initialCar} onSuccess={onClose} /></div><aside className="h-fit rounded-md border border-gray-200 bg-gray-50 p-5"><h3 className="text-base font-semibold">Qanday ishlaydi?</h3><ol className="mt-4 space-y-4 text-sm text-gray-600"><li className="flex gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-gray-900">1</span><span>Kerakli detal, avtomobil va hudud ma’lumotlarini kiriting.</span></li><li className="flex gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-gray-900">2</span><span>So‘rovingiz mos sotuvchilarga yuboriladi.</span></li><li className="flex gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-gray-900">3</span><span>Takliflarni solishtirib, sotuvchi bilan bog‘laning.</span></li></ol></aside></div>}
  </dialog>;
}
