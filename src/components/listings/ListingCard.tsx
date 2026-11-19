'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Check, Copy, MapPin, Package, Phone, Send, Truck, ShieldCheck } from 'lucide-react';
import { LISTING_CONDITIONS, sellerTelegramLink } from '@/lib/catalog';
import { telegramWebApp } from '@/context/TelegramContext';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { StoreLocationBadge } from '@/components/map/StoreLocationBadge';

export interface ListingItem {
  id: string;
  title: string;
  normalizedTitle?: string | null;
  oemNumber?: string | null;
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
  distanceKm?: number | null;
  isVerified?: boolean;
  sellerRating?: number;
  carModels?: string[];
  contactClicks?: number;
  deliveryAvailable?: boolean;
  deliveryDetails?: string | null;
  location?: string | null;
}

interface ListingCardProps {
  listing: ListingItem;
  featured?: boolean;
  eager?: boolean;
}

export function ListingCard({ listing, featured = false, eager = false }: ListingCardProps) {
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
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Nusxalash ishlamadi. OEM kodini belgilab nusxalang.');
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
      const link = sellerTelegramLink(data.seller, listing.title, listing.oemNumber);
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
      className={`group flex min-w-0 flex-col justify-between rounded border border-border bg-white p-3 transition-colors duration-150 hover:border-[#D1D1D6] ${
        featured ? 'md:col-span-2' : ''
      }`}
    >
      <div>
        {/* Top Badges: Condition + Delivery */}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[9px] font-semibold ${conditionBadge.className}`}
          >
            {conditionBadge.label}
          </span>


        </div>

        {/* Image & Title Block */}
        <div className="flex gap-2.5">
          <Link
            href={`/listings/${listing.id}`}
            aria-label={`${listing.title} tafsilotlarini ochish`}
            className="relative block h-[76px] w-[76px] shrink-0 overflow-hidden rounded border border-border bg-gray-50"
          >
            {primaryImage ? (
              <Image
                src={primaryImage}
                alt={listing.title}
                fill
                sizes="76px"
                className="object-contain p-1"
                priority={eager}
                onError={() => setImageError(true)}
              />
            ) : (
              <span className="flex h-full items-center justify-center text-zinc-600">
                <Package className="h-8 w-8" strokeWidth={1.2} />
              </span>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <Link href={`/listings/${listing.id}`} className="group/title block">
              <h3 className="line-clamp-2 text-[13px] font-semibold leading-[18px] text-foreground group-hover/title:text-[#0062CC]">
                {listing.title}
              </h3>
            </Link>

            {/* OEM Kod: 1 bosishda nusxalash */}
            {listing.oemNumber ? (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={copyOem}
                  title="OEM kodini nusxalash"
                  aria-label="OEM kodini nusxalash"
                  aria-live="polite"
                  className="inline-flex max-w-full items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-muted hover:bg-gray-200"
                >
                  <span className="truncate uppercase font-semibold">{listing.oemNumber}</span>
                  {copied ? (
                    <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                      <Check className="h-3 w-3 shrink-0" />
                      <span className="text-[10px]">Nusxalandi!</span>
                    </span>
                  ) : (
                    <Copy className="h-3 w-3 shrink-0 text-muted" />
                  )}
                </button>
              </div>
            ) : (
              <div className="mt-2 font-mono tabular-nums text-[10px] text-zinc-600">OEM KODI YO‘Q</div>
            )}

            {/* Mos modellar */}
            {listing.carModels && listing.carModels.length > 0 && (
              <div className="mt-2 truncate text-[11px] text-muted">
                <span className="text-muted">Mos: </span>
                {listing.carModels.slice(0, 3).join(', ')}
              </div>
            )}
          </div>
        </div>

        {/* Narx & Hudud */}
        <div className="mt-2.5 border-t border-border pt-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted">Narxi</div>
            <PriceDisplay
              priceUzs={listing.priceUzs}
              priceUsd={listing.priceUsd}
              showSecondary
              className="font-mono text-[17px] font-semibold tabular-nums text-foreground"
              secondaryClassName="ml-1.5 font-mono tabular-nums text-[10px] text-muted"
            />
          </div>

          <div className="mt-1 flex items-center gap-1 text-[11px] text-muted">
            <MapPin className="h-3 w-3 text-muted shrink-0" />
            <span className="truncate" title={[listing.region, listing.location].filter(Boolean).join(', ')}>{[listing.region, listing.location].filter(Boolean).join(', ') || 'Hudud ko‘rsatilmagan'}</span>
          </div>
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
        <span className="truncate font-medium flex items-center gap-1">
          {listing.storeName || listing.sellerName || 'Sotuvchi'}
          {listing.isVerified && (
            <span title="Tasdiqlangan do‘kon">
              <ShieldCheck className="h-3 w-3 text-sky-500 inline shrink-0" />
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
      {listing.deliveryAvailable && <p className="mt-1 flex items-center gap-1 text-[10px] text-emerald-800"><Truck size={12} /><span className="truncate">{listing.deliveryDetails || 'Viloyatlarga yetkazib berish bor'}</span></p>}
      {/* Ikki bosqichli Aloqa tugmalari */}
      <div className="mt-2.5 flex gap-1.5 border-t border-border pt-2.5">
        <button
          type="button"
          onClick={handlePhoneCall}
          disabled={isLoadingContact}
          className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded border border-[#007AFF] bg-[#007AFF] px-1 text-[11px] font-bold text-white hover:bg-[#0062CC] disabled:opacity-50"
        >
          <Phone className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{revealedPhone ? revealedPhone : 'Qo‘ng‘iroq qilish'}</span>
        </button>

        <button
          type="button"
          onClick={handleTelegramChat}
          disabled={isLoadingContact}
          className="flex h-9 shrink-0 items-center justify-center gap-1 rounded border border-border px-2 text-[11px] font-medium text-muted hover:bg-gray-50 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5 shrink-0" />
          <span>Telegram</span>
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </article>
  );
}
