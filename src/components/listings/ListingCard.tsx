'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CarFront, Check, Copy, MapPin, Phone, Send, Truck, ShieldCheck } from 'lucide-react';
import { LISTING_CONDITIONS, sellerTelegramLink } from '@/lib/catalog';
import { telegramWebApp } from '@/context/TelegramContext';
import { useCurrency } from '@/context/CurrencyContext';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { StoreLocationBadge } from '@/components/map/StoreLocationBadge';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { PartListButton } from '@/components/listings/PartListButton';
import { PartImagePlaceholder } from '@/components/listings/PartImagePlaceholder';
import { formatListingFreshness } from '@/lib/listing-freshness';
import type { CoordinateSource } from '@/lib/coordinate-source';
import { toast } from 'sonner';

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

interface ListingCardProps {
  listing: ListingItem;
  featured?: boolean;
  eager?: boolean;
}

export function ListingCard({ listing, featured = false, eager = false }: ListingCardProps) {
  const { formatPrice } = useCurrency();
  const [copied, setCopied] = useState(false);
  const [revealedPhone, setRevealedPhone] = useState<string | null>(null);
  const [isLoadingContact, setIsLoadingContact] = useState(false);

  const [error, setError] = useState('');
  const [imageError, setImageError] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);
  const primaryImage = imageError ? null : listing.images?.[0];

  const info = LISTING_CONDITIONS[listing.condition] || LISTING_CONDITIONS.NEW;
  const conditionBadge = { label: info.label, className: info.tone };

  // 2. OEM kod nusxalash
  const copyOem = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!listing.oemNumber) return;
    try {
      await navigator.clipboard.writeText(listing.oemNumber);
      setCopied(true);
      toast.success('OEM kodi nusxalandi');
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Nusxalash ishlamadi. OEM kodini belgilab nusxalang.');
      toast.error('OEM kodini nusxalab bo‘lmadi');
    }
  };

  // 3. Ikki bosqichli aloqa: Qo'ng'iroq qilish & Telegram
  const handlePhoneCall = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isLoadingContact) return;
    setError('');
    if (revealedPhone) { window.location.href = `tel:${revealedPhone.replace(/[^+\d]/g, '')}`; return; }
    setIsLoadingContact(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'phone' }),
      });
      if (!res.ok) throw new Error('Aloqa ma’lumotlarini yuklab bo‘lmadi.');
      if (res.ok) {
        const data = await res.json();
        const phone = data.seller?.phone;
        if (phone) {
          setRevealedPhone(phone);
        } else {
          setError('Sotuvchi telefonini ko‘rsatmagan. Telegram orqali bog‘laning.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aloqa ma’lumotlari yuklanmadi.');
    } finally {
      setIsLoadingContact(false);
    }
  };

  const handleTelegramChat = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isLoadingContact) return;
    setIsLoadingContact(true); setError('');
    const tg = telegramWebApp();
    const popup = !tg?.initData ? window.open('about:blank', '_blank') : null;
    if (popup) popup.opener = null;
    try {
      const response = await fetch(`/api/listings/${listing.id}/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'telegram' }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Aloqa ma’lumotlari yuklanmadi.');
      const link = sellerTelegramLink(
        data.seller,
        listing.title,
        listing.oemNumber,
        formatPrice(listing.priceUzs, listing.priceUsd)
      );
      if (!link) throw new Error('Sotuvchining Telegram manzili ko‘rsatilmagan.');
      if (tg?.initData && tg.openTelegramLink) tg.openTelegramLink(link);
      else if (popup) popup.location.replace(link);
      else window.location.assign(link);
    } catch (failure) {
      popup?.close(); setError(failure instanceof Error ? failure.message : 'Bog‘lanib bo‘lmadi.');
    } finally { setIsLoadingContact(false); }
  };

  return (
    <article
      className={`group flex min-h-[300px] min-w-0 flex-col justify-between rounded border border-border bg-white p-3 hover:border-[#D1D1D6] ${
        featured ? 'md:col-span-2' : ''
      }`}
    >
      <div>
        {/* Top Row: Condition Badge (distinct Yangi vs B/U color) + Delivery */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
          <span
            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[10px] font-semibold tracking-tight ${conditionBadge.className}`}
          >
            {conditionBadge.label}
          </span>
          {listing.deliveryAvailable && (
            <span
              title={listing.deliveryDetails || 'Viloyatlarga yetkazib berish bor'}
              className="inline-flex items-center gap-1 rounded-sm bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800"
            >
              <Truck className="h-3 w-3 shrink-0" />
              <span>Yetkazib berish</span>
            </span>
          )}
        </div>

        {/* Anchor 1 & 2: Part Thumbnail + Title + Vehicle Compatibility + OEM */}
        <div className="flex gap-2.5">
          <Link
            href={`/listings/${listing.id}`}
            aria-label={`${listing.title} tafsilotlarini ochish`}
            className="relative block h-[76px] w-[76px] shrink-0 overflow-hidden rounded border border-border bg-[#F5F5F7]"
          >
            {primaryImage ? (
              <Image
                src={primaryImage}
                alt={listing.title}
                fill
                unoptimized={requiresUnoptimizedImage(primaryImage)}
                sizes="76px"
                quality={90}
                className={primaryImage.toLowerCase().endsWith('.svg') ? 'object-contain p-1' : 'object-cover'}
                priority={eager}
                onError={() => setImageError(true)}
              />
            ) : (
              <PartImagePlaceholder category={listing.category} title={listing.title} size="sm" />
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <Link href={`/listings/${listing.id}`} className="group/title block">
              <h3 className="line-clamp-2 text-sm font-bold leading-[19px] text-[#1D1D1F] group-hover/title:text-[var(--accent-hover)]">
                {listing.title}
              </h3>
            </Link>

            {/* Compatible Cars Pill */}
            <div className="mt-1.5 flex items-center">
              <span className="inline-flex max-w-full items-center gap-1 rounded border border-[#E5E5EA] bg-[#F5F5F7] px-1.5 py-0.5 text-[11px] font-semibold text-[#1D1D1F]">
                <CarFront className="h-3 w-3 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span className="truncate">
                  {listing.carModels && listing.carModels.length > 0
                    ? `${listing.carModels.slice(0, 2).join(', ')}${listing.carModels.length > 2 ? ` +${listing.carModels.length - 2}` : ''}`
                    : 'Universal detal'}
                </span>
              </span>
            </div>

            {/* OEM Kod: 1 bosishda nusxalash */}
            {listing.oemNumber ? (
              <div className="mt-1.5">
                <button
                  type="button"
                  onClick={copyOem}
                  title="OEM kodini nusxalash"
                  aria-label="OEM kodini nusxalash"
                  aria-live="polite"
                  className="inline-flex max-w-full items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#52525B] hover:bg-slate-200"
                >
                  <span className="truncate font-semibold uppercase">{listing.oemNumber}</span>
                  {copied ? (
                    <span className="flex items-center gap-1 font-semibold text-emerald-700">
                      <Check className="h-3 w-3 shrink-0" />
                      <span className="text-[10px]">Nusxalandi!</span>
                    </span>
                  ) : (
                    <Copy className="h-3 w-3 shrink-0 text-muted" />
                  )}
                </button>
              </div>
            ) : (
              <div className="mt-1.5 font-mono text-[10px] tabular-nums text-[#86868B]">OEM KODI YO‘Q</div>
            )}
          </div>
        </div>

        {/* Anchor 4: Narx & Hudud */}
        <div className="mt-3 border-t border-border pt-2.5">
          <div className="min-h-[28px]">
            <PriceDisplay
              priceUzs={listing.priceUzs}
              priceUsd={listing.priceUsd}
              showSecondary
              className="font-mono text-[18px] font-bold tracking-tight tabular-nums text-[#1D1D1F]"
              secondaryClassName="ml-1.5 font-mono text-[11px] font-normal tabular-nums text-[#86868B]"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs font-medium text-[#52525B]">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#86868B]" aria-hidden="true" />
              <span className="truncate" title={[listing.region, listing.location].filter(Boolean).join(', ')}>
                {[listing.region, listing.location].filter(Boolean).join(', ') || 'Hudud ko‘rsatilmagan'}
              </span>
            </span>
            {(() => {
              const freshness = formatListingFreshness(listing.updatedAt, listing.sellerLastActiveAt);
              if (!freshness) return null;
              return (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                    freshness.isRecent ? 'text-emerald-700' : freshness.isStale ? 'text-amber-700' : 'text-[#86868B]'
                  }`}
                >
                  {freshness.isRecent && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
                  <span>{freshness.label}</span>
                </span>
              );
            })()}
          </div>
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
        <span className="flex items-center gap-1 truncate font-medium">
          {listing.storeName || listing.sellerName || 'Sotuvchi'}
          {listing.isVerified && (
            <span title="Tasdiqlangan do‘kon">
              <ShieldCheck className="inline h-3 w-3 shrink-0 text-[var(--accent)]" />
            </span>
          )}
        </span>
        {(listing.marketAddress || listing.locationUrl) && (
          <StoreLocationBadge
            storeName={listing.storeName || listing.sellerName || 'Sotuvchi'}
            sellerId={listing.sellerId}
            marketAddress={listing.marketAddress}
            marketName={listing.marketName}
            marketRow={listing.marketRow}
            shopNumber={listing.shopNumber}
            locationUrl={listing.locationUrl}
            latitude={listing.latitude}
            longitude={listing.longitude}
            distanceKm={listing.distanceKm}
            region={listing.region}
            variant="inline"
            className="max-w-[55%]"
          />
        )}
      </div>
      {/* Single primary CTA + compact secondary outline actions */}
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-border pt-2.5">
        <button
          type="button"
          onClick={handlePhoneCall}
          disabled={isLoadingContact}
          className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-2.5 text-[11px] font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          <Phone className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{revealedPhone ? revealedPhone : 'Qo‘ng‘iroq qilish'}</span>
        </button>

        <button
          type="button"
          onClick={handleTelegramChat}
          disabled={isLoadingContact}
          aria-label="Telegram orqali bog‘lanish"
          title="Telegram orqali bog‘lanish"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[var(--border)] bg-white text-[var(--accent)] hover:border-[var(--border-hover)] hover:bg-slate-50 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <PartListButton
          compact
          part={{
            id: listing.id,
            title: listing.title,
            category: listing.category,
            oemNumber: listing.oemNumber,
            condition: listing.condition,
            priceUzs: listing.priceUzs,
            priceUsd: listing.priceUsd,
            images: listing.images || [],
            carModels: listing.carModels,
          }}
        />
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </article>
  );
}
