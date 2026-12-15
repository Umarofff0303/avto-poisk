'use client';

import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, MapPin, MessageSquare, Star } from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { BuyerPartImagePlaceholder } from '@/components/buyer/BuyerPartImagePlaceholder';
import { PartListButton } from '@/components/listings/PartListButton';
import { toSavedPart } from '@/context/PartListContext';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import type { CoordinateSource } from '@/lib/coordinate-source';
import { useCatalog } from '@/context/CatalogContext';

export interface ListingItem {
  id: string;
  title: string;
  normalizedTitle?: string | null;
  oemNumber?: string | null;
  category?: string | null;
  condition: 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG';
  origin?: 'ORIGINAL' | 'ANALOG' | null;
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
  sellerReviewCount?: number;
  fitmentStatus?: 'not_selected' | 'confirmed' | 'unknown' | 'incompatible';
  carModels?: string[];
  contactClicks?: number;
  deliveryAvailable?: boolean;
  deliveryDetails?: string | null;
  location?: string | null;
  updatedAt?: string | null;
  sellerLastActiveAt?: string | null;
}

function conditionLabel(condition: ListingItem['condition'], origin?: ListingItem['origin']) {
  const quality = condition === 'NEW' ? 'Yangi' : condition === 'USED' ? 'Ishlatilgan' : '';
  const partOrigin = origin || (condition === 'ORIGINAL' || condition === 'ANALOG' ? condition : null);
  const originLabel = partOrigin === 'ORIGINAL' ? 'Original' : partOrigin === 'ANALOG' ? 'Analog' : '';
  return [quality, originLabel].filter(Boolean).join(' · ') || 'Holati ko‘rsatilmagan';
}

function fitmentLabel(fitmentStatus: ListingItem['fitmentStatus'], modelName?: string) {
  if (!modelName) return 'Moslikni tekshirish';
  if (fitmentStatus === 'confirmed') return `${modelName} ga mos`;
  if (fitmentStatus === 'incompatible') return 'Mos emas';
  return 'Moslikni aniqlashtiring';
}

/** Marketplace product card with quick cart icon and primary contact/cart actions. */
export function ListingCard({ listing, eager = false }: { listing: ListingItem; eager?: boolean }) {
  const { selectedCar } = useCatalog();
  const image = listing.images?.[0];
  const models = listing.carModels?.slice(0, 2).join(', ');
  const place = [listing.region, listing.location].filter(Boolean).join(', ');
  const savedPart = toSavedPart(listing);
  const detailHref = `/listings/${encodeURIComponent(listing.id)}`;
  const isConfirmedFitment = listing.fitmentStatus === 'confirmed';

  return (
    <article className="listing-card flex min-w-0 flex-col rounded-xl border border-[#E4E7EC] bg-white p-2 transition-colors hover:border-[#C9D0D8]">
      <div className="relative">
        <Link
          href={detailHref}
          aria-label={`${listing.title} tafsilotlarini ko‘rish`}
          className="relative block aspect-[5/4] overflow-hidden rounded-lg bg-[#F1F3F5]"
        >
          {image ? (
            <Image
              src={image}
              alt={listing.title}
              fill
              sizes="(max-width: 639px) 48vw, (max-width: 1279px) 30vw, 24vw"
              priority={eager}
              unoptimized={requiresUnoptimizedImage(image)}
              className={image.toLowerCase().endsWith('.svg') ? 'object-contain p-2' : 'object-cover'}
            />
          ) : (
            <BuyerPartImagePlaceholder />
          )}
        </Link>
        <PartListButton compact part={savedPart} className="absolute right-2 top-2" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col pt-3">
        <PriceDisplay
          priceUzs={listing.priceUzs}
          priceUsd={listing.priceUsd}
          monospace={false}
          className="text-base font-bold tracking-tight text-[var(--ink)] sm:text-xl"
        />
        <Link href={detailHref} className="mt-1 min-h-10 text-sm leading-5 text-[var(--ink)] hover:underline">
          <span className="line-clamp-2">{listing.title}</span>
        </Link>

        <div className="mt-2 min-h-[4.5rem] space-y-1.5 text-xs leading-4 text-[#586573]">
          <p className="truncate">
            {listing.category || 'Ehtiyot qism'} · {conditionLabel(listing.condition, listing.origin)}
          </p>
          {listing.oemNumber && <p className="truncate font-mono tabular-nums">OEM: {listing.oemNumber}</p>}
          <p className={`flex items-center gap-1 truncate ${isConfirmedFitment ? 'font-semibold text-[#16865C]' : 'text-[#586573]'}`}>
            {isConfirmedFitment ? <CheckCircle2 size={14} aria-hidden="true" /> : <MapPin size={13} aria-hidden="true" />}
            {fitmentLabel(listing.fitmentStatus, selectedCar?.modelName)}
          </p>
          <p className="listing-location flex items-center justify-between gap-2 truncate">
            <span className="flex min-w-0 items-center gap-1 truncate">
              <MapPin size={12} className="shrink-0" aria-hidden="true" />
              {place || 'Hudud ko‘rsatilmagan'}
              {typeof listing.distanceKm === 'number' ? ` · ${listing.distanceKm.toFixed(1)} km` : ''}
            </span>
            {listing.sellerReviewCount ? (
              <span className="flex shrink-0 items-center gap-1">
                <Star size={12} fill="currentColor" aria-hidden="true" />
                {listing.sellerRating?.toFixed(1)}
              </span>
            ) : (
              <span className="shrink-0">Hali baholanmagan</span>
            )}
          </p>
          {models && <p className="truncate text-[11px]">Sotuvchi ko‘rsatgan: {models}</p>}
        </div>

        <div className="listing-actions mt-3 grid grid-cols-2 gap-2 border-t border-[#E4E7EC] pt-2">
          <Link
            href={`${detailHref}#contact`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md text-xs font-semibold text-[#164E63] transition-colors hover:bg-[#E2EAF0]"
          >
            <MessageSquare size={15} aria-hidden="true" />
            <span>Bog‘lanish</span>
          </Link>
          <PartListButton variant="action" part={savedPart} />
        </div>
      </div>
    </article>
  );
}
