'use client';

import Image from 'next/image';
import { X } from 'lucide-react';

export function AdminTopUpReceiptPreview({ image, onClose }: { image: string | null; onClose: () => void }) {
  if (!image) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="To‘lov cheki rasmi" onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div onClick={(event) => event.stopPropagation()} className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-md border border-[var(--border)] bg-white p-2">
        <button type="button" onClick={onClose} aria-label="Chekni yopish" className="absolute right-3 top-3 rounded bg-white p-2 text-[var(--foreground)] hover:bg-slate-100"><X aria-hidden="true" className="size-4" /></button>
        <Image src={image} alt="To‘lov cheki" width={1280} height={960} unoptimized className="max-h-[85vh] w-auto rounded object-contain" />
      </div>
    </div>
  );
}
