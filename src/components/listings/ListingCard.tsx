'use client';

import Image from 'next/image';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { BuyerPartImagePlaceholder } from '@/components/buyer/BuyerPartImagePlaceholder';
import { PartListButton } from '@/components/listings/PartListButton';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import type { CoordinateSource } from '@/lib/coordinate-source';

export interface ListingItem {
  id: string;
  title: string;
  normalizedTitle?: string | null;
  oemNumber?: string | null;
  category?: string | null;
  condition: 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG';
  priceUzs: number;
  priceUsd: number;
  images: string[];
  region?: string | null;
  sellerId?: string | null;
  sellerName?: string | null;
  storeName?: string | null;
  phone?: string | null;
  addressNote?: string | null;
  marketAddress?: string | null;
  marketName?: string | null;
  marketRow?: string | null;
  shopNumber?: string | null;
  locationUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinateSource?: CoordinateSource;
  distanceKm?: number | null;
  isVerified?: boolean;
  sellerRating?: number;
  carModels?: string[];
  contactClicks?: number;
  deliveryAvailable?: boolean;
  deliveryDetails?: string | null;
  location?: string | null;
  updatedAt?: string | null;
  sellerLastActiveAt?: string | null;
}

function conditionLabel(condition: ListingItem['condition']) {
  return { NEW: 'Yangi', USED: 'Ishlatilgan', ORIGINAL: 'Original', ANALOG: 'Analog' }[condition];
}

export function ListingCard({ listing, eager = false }: { listing: ListingItem; eager?: boolean }) {
  const image = listing.images?.[0];
  const models = listing.carModels?.slice(0, 2).join(', ');
  const place = [listing.region, listing.location].filter(Boolean).join(', ');
  const savedPart = {
    id: listing.id,
    title: listing.title,
    category: listing.category,
    oemNumber: listing.oemNumber,
    condition: listing.condition,
    priceUzs: listing.priceUzs,
    priceUsd: listing.priceUsd,
    images: listing.images || [],
    carModels: listing.carModels,
  };

  return <article className="flex min-w-0 flex-col overflow-hidden rounded border border-[#E2E5EA] bg-white">
    <div className="relative">
      <Link href={`/listings/${encodeURIComponent(listing.id)}`} aria-label={`${listing.title} tafsilotlarini ko‘rish`} className="relative block aspect-[4/3] bg-[#F0F2F5]">
        {image ? <Image src={image} alt={listing.title} fill sizes="(max-width: 639px) 48vw, (max-width: 1279px) 30vw, 24vw" priority={eager} unoptimized={requiresUnoptimizedImage(image)} className={image.toLowerCase().endsWith('.svg') ? 'object-contain p-2' : 'object-cover'} />
          : <BuyerPartImagePlaceholder />}
      </Link>
      <PartListButton compact part={savedPart} className="absolute right-2 top-2 border-[#E2E5EA] bg-white/95" />
    </div>
    <div className="flex min-w-0 flex-1 flex-col p-3">
      <p className="text-[11px] font-medium text-[#667085]">{conditionLabel(listing.condition)}</p>
      <Link href={`/listings/${encodeURIComponent(listing.id)}`} className="mt-1 min-h-10 text-sm font-medium leading-5 text-[#182230] hover:text-[#0A1F44]">
        <span className="line-clamp-2">{listing.title}</span>
      </Link>
      <PriceDisplay priceUzs={listing.priceUzs} priceUsd={listing.priceUsd} monospace={false} className="mt-2 text-base font-bold tracking-tight text-[#182230]" secondaryClassName="ml-1.5 text-[11px] font-normal text-[#667085]" />
      <div className="mt-2 min-h-9 space-y-1 text-[11px] leading-4 text-[#667085]">
        {models && <p className="truncate" title={listing.carModels?.join(', ')}>{models}</p>}
        <p className="flex items-center gap-1 truncate" title={place || undefined}><MapPin size={12} className="shrink-0" aria-hidden="true" />{place || 'Hudud ko‘rsatilmagan'}{typeof listing.distanceKm === 'number' ? ` · ${listing.distanceKm.toFixed(1)} km` : ''}</p>
      </div>
      <Link href={`/listings/${encodeURIComponent(listing.id)}`} className="mt-3 inline-flex h-9 items-center justify-center rounded bg-[#0A1F44] px-3 text-xs font-semibold text-white hover:bg-[#0D3E7C]">E’lonni ko‘rish</Link>
    </div>
  </article>;
}
