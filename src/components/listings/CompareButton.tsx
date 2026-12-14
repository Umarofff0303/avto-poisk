'use client';

import { useCompare } from '@/context/CompareContext';
import type { ListingItem } from '@/components/listings/ListingCard';

export function CompareButton({ listing }: { listing: ListingItem }) {
  const { items, ready, toggle } = useCompare();
  const selected = items.some(item => item.id === listing.id);
  const label = selected ? 'Solishtirishdan olib tashlash' : 'Solishtirishga qo‘shish';

  return <button type="button" aria-pressed={selected} aria-label={label} disabled={!ready}
    onClick={() => toggle({
      id: listing.id,
      title: listing.title,
      category: listing.category || null,
      oemNumber: listing.oemNumber || null,
      condition: listing.condition,
      priceUzs: listing.priceUzs,
      priceUsd: listing.priceUsd,
      carModels: listing.carModels || [],
      imageUrl: listing.images?.[0] || null,
      region: listing.region || null,
      sellerName: listing.storeName || listing.sellerName || null,
      deliveryAvailable: Boolean(listing.deliveryAvailable),
    })}
    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold disabled:opacity-60 ${selected ? 'border-[#164E63] bg-[#E2EAF0] text-[#164E63]' : 'border-[#E4E7EC] bg-white text-[#17212B] hover:border-[#164E63]'}`}>
    <span aria-hidden="true" className={`grid size-4 shrink-0 place-items-center rounded-sm border ${selected ? 'border-[#164E63] bg-[#164E63] text-white' : 'border-[#A8B1BC]'}`}>{selected ? '✓' : null}</span>
    {selected ? 'Tanlangan' : 'Solishtirish'}
  </button>;
}
