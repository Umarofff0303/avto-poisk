'use client';
import Image from 'next/image';
import Link from 'next/link';
import { ImageOff, Loader2, Check, Car } from 'lucide-react';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { CarModelPicker } from '@/components/search/CarModelPicker';
import type { InventoryRowState } from './useInventoryRow';
export function InventoryDetailCell({ state }: { state: InventoryRowState }) {
  const { listing, isDraft, selectingModel, selectedModels, setSelectedModels, busy, activateWithModel, setSelectingModel } = state;
  return (<td data-label="Detal" className="w-[35%] min-w-60 px-4 py-3">
        <div className="mb-3 flex items-start gap-3"><div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-[var(--surface-muted)]">{listing.images[0] ? <Image src={listing.images[0]} alt="" fill sizes="64px" unoptimized={requiresUnoptimizedImage(listing.images[0])} className="object-contain" /> : <ImageOff className="m-5 size-6 text-muted" aria-label="Rasm mavjud emas" />}</div><Link href={`/listings/${listing.id}`} className="text-sm font-medium hover:underline">
          {listing.title}
        </Link></div>
        <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
          <span className="font-mono tabular-nums">{listing.oemNumber || 'OEM yo‘q'}</span>
          {listing.category && <><span>·</span><span>{listing.category}</span></>}
          <span>·</span>
          <span>{listing.condition === 'USED' ? 'Ishlatilgan' : 'Yangi'}{listing.origin ? ` · ${listing.origin === 'ORIGINAL' ? 'Original' : 'Analog'}` : ''}</span>
          {isDraft && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              Model kutilmoqda
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-gray-400">
          {listing.carModels && listing.carModels.length > 0
            ? `${listing.carBrands?.length ? `${listing.carBrands.join(', ')}: ` : ''}${listing.carModels.join(' · ')}`
            : 'Avtomobil modeli biriktirilmagan'}
        </p>

        {/* Model Selector for DRAFT / NEEDS_REVIEW listings */}
        {isDraft && (
          <div className="mt-2 rounded border border-amber-200 bg-amber-50/60 p-2 text-xs">
            {selectingModel ? (
              <div className="space-y-2">
                <CarModelPicker selectedModels={selectedModels} onChange={setSelectedModels} multiple={false}
                  label="Avtomobil modeli" hint="Modelni qidiring yoki katalogda bo‘lmasa qo‘shing." compact />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !selectedModels[0]}
                    onClick={activateWithModel}
                    className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    Faollashtirish
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSelectingModel(false)}
                    className="h-7 px-2 text-xs text-gray-500 hover:text-gray-700"
                  >
                    Bekor qilish
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSelectingModel(true)}
                className="inline-flex items-center gap-1 font-semibold text-amber-900 underline hover:text-amber-700"
              >
                <Car size={13} />
                Model tanlash va faollashtirish
              </button>
            )}
          </div>
        )}
      </td>);
}
