'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Check, Copy, MapPin, Package, Phone, Send } from 'lucide-react';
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
  NEW: { label: 'YANGI', className: 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300' },
  USED: { label: 'ISHLANGAN', className: 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400' },
  ORIGINAL: { label: 'ORIGINAL', className: 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300' },
  ANALOG: { label: 'ANALOG', className: 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400' },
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
    <article className={`group flex min-w-0 flex-col rounded-md border border-zinc-200/80 bg-white p-3.5 transition-colors duration-150 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#121215] dark:hover:border-zinc-600 sm:p-4 ${featured ? 'md:col-span-2' : ''}`}>
      <div className="flex min-w-0 gap-3.5">
        <Link
          href={`/listings/${listing.id}`}
          aria-label={`${listing.title} tafsilotlarini ochish`}
          className={`relative block shrink-0 overflow-hidden rounded-sm border border-zinc-200/80 bg-zinc-100 dark:border-zinc-800 dark:bg-[#09090b] ${featured ? 'h-24 w-24 sm:h-32 sm:w-36' : 'h-20 w-20 sm:h-24 sm:w-24'}`}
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
            <span className="flex h-full items-center justify-center text-zinc-400 dark:text-zinc-700" aria-hidden="true"><Package className="h-8 w-8" strokeWidth={1} /></span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center">
            <span className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wider ${conditionInfo.className}`}>
              {conditionInfo.label}
            </span>
          </div>
          <Link href={`/listings/${listing.id}`} className="group/title block">
            <h3 className="line-clamp-2 font-display text-sm font-semibold leading-5 tracking-display text-zinc-900 transition-colors group-hover/title:text-zinc-600 dark:text-zinc-100 dark:group-hover/title:text-white sm:text-[15px]">
              {listing.title}
            </h3>
          </Link>

          {listing.oemNumber ? (
            <div className="mt-2 min-w-0">
              <button
                type="button"
                onClick={copyOem}
                title="OEM kodini nusxalash"
                aria-label="OEM kodini nusxalash"
                className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-xs tracking-wider text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-zinc-100"
              >
                <span className="truncate uppercase">{listing.oemNumber}</span>
                {copied ? <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3 shrink-0" />}
              </button>
            </div>
          ) : (
            <div className="mt-2 font-mono text-[9px] tracking-wide text-zinc-500 dark:text-zinc-600">OEM KODI KO‘RSATILMAGAN</div>
          )}
        </div>
      </div>

      <div className={`mt-3 grid grid-cols-1 gap-2.5 border-t border-zinc-200/80 pt-3 dark:border-zinc-800 ${featured ? 'sm:grid-cols-[1.1fr_1fr]' : ''}`}>
        <div>
          <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-600">Narx</div>
          <PriceDisplay
            priceUzs={listing.priceUzs}
            priceUsd={listing.priceUsd}
            showSecondary
            className="mt-0.5 font-mono text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100"
            secondaryClassName="ml-2 font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-500"
          />
        </div>

        <div className={`flex min-w-0 items-end justify-between gap-3 ${featured ? 'sm:border-l sm:border-zinc-200/80 sm:pl-4 dark:sm:border-zinc-800' : ''}`}>
          <div className="min-w-0">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-600">Sotuvchi</div>
            <p className="mt-0.5 truncate text-[11px] font-medium text-zinc-700 dark:text-zinc-300">{listing.sellerName || 'Sotuvchi'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-500">
            <MapPin className="h-3 w-3 text-zinc-400 dark:text-zinc-600" />
            <span className="max-w-[110px] truncate">{listing.region || 'O‘zbekiston'}</span>
          </div>
        </div>
      </div>

      {listing.carModels?.length ? (
        <div className="mt-2.5 border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800">
          <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-600">Mos avtomobillar</div>
          <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-600 dark:text-zinc-400">{listing.carModels.join(' · ')}</p>
        </div>
      ) : null}

      <div className="mt-3 flex items-center gap-2 border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
        <Link
          href={`/listings/${listing.id}`}
          className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-sm border border-zinc-300 bg-zinc-100 px-2 text-[10px] font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
        >
          TMA da ochish <ArrowUpRight className="h-3 w-3" />
        </Link>
        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('phone')}
          aria-label="Sotuvchiga qo‘ng‘iroq qilish"
          className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-sm border border-zinc-200 text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-100"
        >
          <Phone className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('telegram')}
          aria-label={contactData?.telegramUsername ? `Telegram: ${contactData.telegramUsername}` : 'Sotuvchi bilan Telegram orqali bog‘lanish'}
          className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-sm border border-zinc-200 text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-600 dark:hover:text-zinc-100"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}
