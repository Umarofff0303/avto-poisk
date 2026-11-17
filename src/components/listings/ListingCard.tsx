'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Car, Check, Copy, MapPin, Package, Phone, Send } from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';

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
  sellerName?: string | null;
  sellerRating?: number;
  carModels?: string[];
  contactClicks?: number;
}

interface ListingCardProps {
  listing: ListingItem;
  featured?: boolean;
}

const CONDITION_LABELS: Record<ListingItem['condition'], { label: string; className: string }> = {
  NEW: { label: 'YANGI', className: 'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-400' },
  USED: { label: 'ISHLATILGAN', className: 'border-white/[0.08] bg-white/[0.03] text-zinc-400' },
  ORIGINAL: { label: 'ORIGINAL', className: 'border-white/[0.08] bg-white/[0.03] text-zinc-300' },
  ANALOG: { label: 'ANALOG', className: 'border-white/[0.08] bg-white/[0.03] text-zinc-400' },
};

export function ListingCard({ listing, featured = false }: ListingCardProps) {
  const [contactData, setContactData] = useState<{
    phone?: string | null;
    telegramUsername?: string | null;
  } | null>(null);
  const [loadingAction, setLoadingAction] = useState<'phone' | 'telegram' | null>(null);
  const [copied, setCopied] = useState(false);

  const primaryImage = listing.images?.[0];
  const conditionInfo = CONDITION_LABELS[listing.condition] || CONDITION_LABELS.NEW;

  const handleContact = async (channel: 'phone' | 'telegram') => {
    setLoadingAction(channel);
    try {
      const res = await fetch(`/api/listings/${listing.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });

      if (res.ok) {
        const data = await res.json();
        setContactData(data.seller);

        if (channel === 'phone' && data.seller.phone) {
          window.location.href = `tel:${data.seller.phone}`;
        } else if (channel === 'telegram') {
          if (data.seller.telegramUsername) {
            const cleanUser = data.seller.telegramUsername.replace(/^@/, '');
            window.open(`https://t.me/${cleanUser}`, '_blank', 'noopener,noreferrer');
          } else if (data.seller.phone) {
            window.open(`https://t.me/+${data.seller.phone.replace(/\D/g, '')}`, '_blank', 'noopener,noreferrer');
          }
        }
      }
    } catch (error) {
      console.error('Contact error:', error);
    } finally {
      setLoadingAction(null);
    }
  };

  const copyOem = async () => {
    if (!listing.oemNumber) return;
    try {
      await navigator.clipboard.writeText(listing.oemNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch (error) {
      console.error('Could not copy OEM code:', error);
    }
  };

  return (
    <article className={`precision-card engine-hover-card group flex min-w-0 flex-col rounded-2xl p-3.5 sm:p-4.5 border border-white/[0.08] ${featured ? 'md:col-span-2 hud-glow' : ''}`}>
      <div className="flex min-w-0 gap-3.5">
        <Link
          href={`/listings/${listing.id}`}
          aria-label={`${listing.title} tafsilotlarini ochish`}
          className={`relative block shrink-0 overflow-hidden border border-white/[0.08] bg-[#09090b] ${featured ? 'h-24 w-24 sm:h-32 sm:w-36' : 'h-20 w-20 sm:h-24 sm:w-24'}`}
        >
          {primaryImage ? (
            <Image
              src={primaryImage}
              alt={listing.title}
              fill
              sizes={featured ? '144px' : '96px'}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-zinc-700" aria-hidden="true"><Package className="h-8 w-8" strokeWidth={1} /></span>
          )}
          <span className="absolute bottom-1.5 left-1.5 border border-white/10 bg-[#09090b]/85 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wide text-zinc-300">
            {conditionInfo.label}
          </span>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.15em] text-zinc-600">
            <span className="h-1 w-1 rounded-full bg-emerald-400" />
            Faol e’lon
          </div>
          <Link href={`/listings/${listing.id}`} className="group/title block">
            <h3 className="line-clamp-2 font-display text-sm font-semibold leading-5 tracking-display text-zinc-100 transition-colors group-hover/title:text-white sm:text-[15px]">
              {listing.title}
            </h3>
          </Link>

          {listing.oemNumber ? (
            <div className="mt-2 flex items-center gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">OEM</span>
              <span className="truncate font-mono text-[10px] font-medium tabular-nums text-zinc-300">{listing.oemNumber}</span>
              <button
                type="button"
                onClick={copyOem}
                title="OEM kodini nusxalash"
                aria-label="OEM kodini nusxalash"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-zinc-600 transition-colors hover:text-teal-200"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              </button>
              {copied ? <span className="font-mono text-[8px] text-emerald-400">NUSXALANDI</span> : null}
            </div>
          ) : (
            <div className="mt-2 font-mono text-[9px] text-zinc-600">OEM KODI KO‘RSATILMAGAN</div>
          )}

          {listing.carModels?.length ? (
            <div className="mt-2 flex min-w-0 items-center gap-1.5 text-[10px] text-zinc-500">
              <Car className="h-3 w-3 shrink-0 text-zinc-600" />
              <span className="truncate">{listing.carModels.join(', ')}</span>
            </div>
          ) : null}
        </div>
      </div>

      <div className={`mt-3 grid grid-cols-1 gap-3 border-t border-white/[0.08] pt-3 ${featured ? 'sm:grid-cols-[1.1fr_1fr]' : ''}`}>
        <div>
          <div className="font-mono text-[8px] uppercase tracking-[0.15em] text-zinc-600">Narx</div>
          <PriceDisplay
            priceUzs={listing.priceUzs}
            priceUsd={listing.priceUsd}
            showSecondary
            className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100"
            secondaryClassName="ml-2 font-mono text-[10px] tabular-nums text-zinc-500"
          />
        </div>

        <div className={`flex min-w-0 items-end justify-between gap-3 ${featured ? 'sm:border-l sm:border-white/[0.08] sm:pl-4' : ''}`}>
          <div className="min-w-0">
            <div className="font-mono text-[8px] uppercase tracking-[0.15em] text-zinc-600">Sotuvchi</div>
            <p className="mt-1 truncate text-[11px] font-medium text-zinc-300">{listing.sellerName || 'Sotuvchi'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 text-[10px] text-zinc-500">
            <MapPin className="h-3 w-3 text-zinc-600" />
            <span className="max-w-[110px] truncate">{listing.region || 'O‘zbekiston'}</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-white/[0.08] pt-3">
        <Link
          href={`/listings/${listing.id}`}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 border border-teal-400/25 bg-teal-400/[0.06] px-2 text-[10px] font-semibold text-teal-200 transition-colors hover:border-teal-400/50 hover:bg-teal-400/10"
        >
          TMA da ochish <ArrowUpRight className="h-3 w-3" />
        </Link>
        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('phone')}
          aria-label="Sotuvchiga qo‘ng‘iroq qilish"
          className="inline-flex h-8 w-9 shrink-0 items-center justify-center border border-white/[0.08] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
        >
          <Phone className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('telegram')}
          aria-label={contactData?.telegramUsername ? `Telegram: ${contactData.telegramUsername}` : 'Sotuvchi bilan Telegram orqali bog‘lanish'}
          className="inline-flex h-8 w-9 shrink-0 items-center justify-center border border-white/[0.08] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}
