'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Phone, Send, MapPin, Star, ShieldCheck, Car } from 'lucide-react';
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
}

const CONDITION_LABELS: Record<string, { label: string; color: string }> = {
  NEW: { label: 'Yangi', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  USED: { label: 'Ishlatilgan', color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  ORIGINAL: { label: 'Original GM/OEM', color: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  ANALOG: { label: 'Analog / Dublikat', color: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' },
};

export function ListingCard({ listing }: ListingCardProps) {
  const [contactData, setContactData] = useState<{
    phone?: string | null;
    telegramUsername?: string | null;
  } | null>(null);
  const [loadingAction, setLoadingAction] = useState<'phone' | 'telegram' | null>(null);

  const primaryImage =
    listing.images && listing.images.length > 0
      ? listing.images[0]
      : '/images/part-placeholder.webp';

  const conditionInfo =
    CONDITION_LABELS[listing.condition] || { label: listing.condition, color: 'bg-slate-100 text-slate-800' };

  // Trigger contact action and track telemetry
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
            window.open(`https://t.me/${cleanUser}`, '_blank');
          } else if (data.seller.phone) {
            window.open(`https://t.me/+${data.seller.phone.replace(/\D/g, '')}`, '_blank');
          }
        }
      }
    } catch (err) {
      console.error('Contact error:', err);
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <Link href={`/listings/${listing.id}`} className="block">
        {/* Image Container with WebP format */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
          <Image
            src={primaryImage}
            alt={listing.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />

          {/* Condition Badge */}
          <div className="absolute left-2.5 top-2.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold backdrop-blur-md ${conditionInfo.color}`}
            >
              {conditionInfo.label}
            </span>
          </div>

          {/* OEM Number Badge */}
          {listing.oemNumber && (
            <div className="absolute right-2.5 top-2.5">
              <span className="rounded-md bg-slate-900/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-md">
                OEM: {listing.oemNumber}
              </span>
            </div>
          )}
        </div>

        {/* Content details */}
        <div className="p-4">
          {/* Price display with instant reactive currency switch */}
          <div className="mb-2">
            <PriceDisplay
              priceUzs={listing.priceUzs}
              priceUsd={listing.priceUsd}
              showSecondary={true}
              className="text-lg font-bold text-slate-900 dark:text-white"
              secondaryClassName="text-xs text-slate-500 dark:text-slate-400 ml-2"
            />
          </div>

          {/* Title */}
          <h3 className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {listing.title}
          </h3>

          {/* Compatible cars badge */}
          {listing.carModels && listing.carModels.length > 0 && (
            <div className="mt-2.5 flex items-center space-x-1.5 text-xs text-slate-600 dark:text-slate-400">
              <Car className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              <span className="truncate">
                Mos keladi: <b>{listing.carModels.join(', ')}</b>
              </span>
            </div>
          )}

          {/* Seller metadata & Region */}
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center space-x-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{listing.region || "O'zbekiston"}</span>
            </div>

            <div className="flex items-center space-x-1 text-amber-500">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold">{listing.sellerRating || '5.0'}</span>
            </div>
          </div>
        </div>
      </Link>

      {/* Action Buttons: Phone & Telegram with click telemetry */}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('phone')}
          className="inline-flex items-center justify-center space-x-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200 active:scale-95 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Phone className="h-3.5 w-3.5 text-emerald-600" />
          <span>{contactData?.phone || "Qo'ng'iroq"}</span>
        </button>

        <button
          type="button"
          disabled={loadingAction !== null}
          onClick={() => handleContact('telegram')}
          className="inline-flex items-center justify-center space-x-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 active:scale-95 disabled:opacity-50 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
        >
          <Send className="h-3.5 w-3.5 text-blue-600" />
          <span>Telegram</span>
        </button>
      </div>
    </div>
  );
}

