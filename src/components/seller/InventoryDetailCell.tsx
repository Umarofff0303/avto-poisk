'use client';
import Image from 'next/image';
import Link from 'next/link';
import { Package, Loader2, Check, Car } from 'lucide-react';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { PART_ZONES } from '@/lib/part-zones';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { CarModelPicker } from '@/components/search/CarModelPicker';
import type { InventoryRowState } from './useInventoryRow';
export function InventoryDetailCell({ state }: { state: InventoryRowState }) {
  const { listing, isDraft, selectingModel, selectedModels, setSelectedModels, busy, activateWithModel, setSelectingModel } = state;
  const zone = PART_ZONES.find(item => item.label === listing.category || item.id === listing.category);
  const models = [listing.carBrands?.join(', '), listing.carModels?.join(' · ')].filter(Boolean).join(' ');
  const condition = listing.condition === 'USED' ? 'Ishlatilgan' : 'Yangi';
  return (<td data-label="Detal" className="px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 text-slate-500">
            {listing.images[0] ? <Image src={listing.images[0]} alt="" fill sizes="56px" unoptimized={requiresUnoptimizedImage(listing.images[0])} className="object-contain"/>
              : <span role="img" aria-label="Rasm mavjud emas" title={listing.category || 'Rasm mavjud emas'}>
                {zone ? <CategoryIcon category={zone.id} className="size-9"/> : <Package size={24}/>}
              </span>}
          </div>
          <div className="min-w-0 space-y-1 text-xs text-gray-600">
            <div className="text-sm font-semibold text-gray-900">
              {listing.status === 'ACTIVE' ? <Link href={'/listings/' + listing.id} className="hover:text-blue-700 hover:underline">{listing.title}</Link> : listing.title}
            </div>
            <p>{listing.oemNumber && <span className="font-mono">OEM {listing.oemNumber} · </span>}{condition}{listing.origin ? (listing.origin === 'ORIGINAL' ? ' · Original' : ' · Analog') : ''}</p>
            <p>{[models, listing.category].filter(Boolean).join(' · ') || 'Model biriktirilmagan'}</p>
          </div>
        </div>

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
