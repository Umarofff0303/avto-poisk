'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Phone,
  Send,
  MapPin,
  ShieldCheck,
  Tag,
  Car,
  Copy,
  Check,
  AlertCircle,
  Eye,
  Calendar,
  Maximize2,
  X,
  CheckCircle2,
  ExternalLink,
  Store,
} from 'lucide-react';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { triggerHaptic } from '@/lib/tma-haptic';
import { StoreLocationBadge } from '@/components/map/StoreLocationBadge';
import { PartsMap } from '@/components/map/PartsMap';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';
import { Compass, Navigation } from 'lucide-react';
import { coordinateSourceLabel, type CoordinateSource } from '@/lib/coordinate-source';

interface ListingDetail {
  id: string;
  title: string;
  normalizedTitle?: string;
  oemNumber?: string;
  category?: string;
  condition: string;
  priceUsd: number;
  priceUzs: number;
  currency: string;
  description?: string;
  images: string[];
  status: string;
  contactClicks: number;
  createdAt: string;
  seller: {
    id: string;
    name: string;
    storeName?: string | null;
    marketName?: string | null;
    marketRow?: string | null;
    shopNumber?: string | null;
    marketAddress?: string | null;
    locationUrl?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    coordinateSource?: CoordinateSource;
    isVerified?: boolean;
    phone?: string;
    region?: string;
    telegramUsername?: string;
  };
  compatibleModels: {
    id: string;
    name: string;
    brandName: string;
  }[];
}

export default function ListingDetailView({ listingId }: { listingId: string }) {
  const router = useRouter();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOem, setCopiedOem] = useState(false);

  useEffect(() => {
    async function fetchListing() {
      try {
        const res = await fetch(`/api/listings/${listingId}`);
        if (!res.ok) {
          throw new Error('E‘lon topilmadi yoki o‘chirilgan');
        }
        const data = await res.json();
        setListing(data);
      } catch (err: any) {
        setErrorMsg(err.message || 'Serverda xatolik yuz berdi');
      } finally {
        setIsLoading(false);
      }
    }
    fetchListing();
  }, [listingId]);

  const handleCopyOem = () => {
    if (listing?.oemNumber) {
      navigator.clipboard.writeText(listing.oemNumber);
      setCopiedOem(true);
      triggerHaptic('success');
      setTimeout(() => setCopiedOem(false), 2000);
    }
  };

  const handleContactClick = async (channel: 'phone' | 'telegram') => {
    if (!listing) return;
    triggerHaptic('selection');
    try {
      fetch(`/api/listings/${listing.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      }).catch(() => {});
    } catch {}

    if (channel === 'phone' && listing.seller.phone) {
      window.location.href = `tel:${listing.seller.phone}`;
    } else if (channel === 'telegram' && listing.seller.telegramUsername) {
      const cleanUsername = listing.seller.telegramUsername.replace(/^@/, '');
      window.open(`https://t.me/${cleanUsername}`, '_blank');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (errorMsg || !listing) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
          E‘lon topilmadi
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {errorMsg || 'Ushbu e‘lon mavjud emas yoki sotuvchi tomonidan o‘chirilgan.'}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-blue-600 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Bosh sahifaga qaytish</span>
        </Link>
      </div>
    );
  }

  const primaryImage = listing.images?.[selectedImageIndex] || listing.images?.[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {/* Back button */}
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Orqaga</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Eye className="h-3.5 w-3.5" />
          <span>{listing.contactClicks} marta ko‘rildi</span>
        </div>
      </div>

      {listing.status === 'SOLD' && (
        <div className="mb-6 rounded-lg bg-amber-500/10 border border-amber-500/30 p-4 text-xs font-bold text-amber-500 flex items-center gap-2">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>Ushbu ehtiyot qismi sotilgan va hozirda omborda mavjud emas.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Gallery Column (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
            {primaryImage ? (
              <Image
                src={primaryImage}
                alt={listing.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-contain p-2 cursor-pointer"
                onClick={() => setIsLightboxOpen(true)}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400 text-xs">
                Rasm yuklanmagan
              </div>
            )}

            {primaryImage && (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                aria-label="Rasmni to‘liq hajmda ochish"
                className="absolute bottom-3 right-3 rounded-lg bg-slate-900/60 p-2 text-white backdrop-blur-xs hover:bg-slate-900/80 transition-colors"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Thumbnails */}
          {listing.images && listing.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {listing.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                    selectedImageIndex === idx
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-slate-200 opacity-60 hover:opacity-100 dark:border-slate-800'
                  }`}
                >
                  <Image
                    src={img}
                    alt={`${listing.title} ${idx + 1}`}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Compatible cars */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Car className="h-4 w-4 text-blue-500" />
                <span>Mos keluvchi avtomobillar</span>
              </h3>
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Aniq moslik
                </span>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                listing.compatibleModels.map((cm) => (
                  <span
                    key={cm.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600/20 bg-blue-600/5 px-2.5 py-1 text-xs font-semibold text-blue-600"
                  >
                    <Check className="h-3 w-3 text-blue-500" />
                    <span>{cm.brandName} {cm.name}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400">Universal detal — barcha mashinalarga mos</span>
              )}
            </div>
          </div>

          {/* Description */}
          {listing.description && (
            <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tavsif
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {listing.description}
              </p>
            </div>
          )}
        </div>

        {/* Info & Seller Column (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {/* Category */}
            {listing.category && (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Tag className="h-3 w-3" />
                <span>{listing.category}</span>
              </div>
            )}

            {/* Title */}
            <h1 className="mt-3 text-xl font-black text-slate-900 dark:text-white">
              {listing.title}
            </h1>

            {/* OEM Number with copy button */}
            {listing.oemNumber && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-slate-400">OEM:</span>
                <button
                  type="button"
                  onClick={handleCopyOem}
                  title="OEM kodini nusxalash"
                  aria-label="OEM kodini nusxalash"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>{listing.oemNumber}</span>
                  {copiedOem ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              </div>
            )}

            {/* Condition badge */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs text-slate-400">Holati:</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {listing.condition === 'NEW'
                    ? 'Yangi mahsulot'
                    : listing.condition === 'ORIGINAL'
                    ? 'Original OEM/GM'
                    : listing.condition === 'USED'
                    ? 'Ishlatilgan (B/U)'
                    : 'Analog'}
                </span>
              </span>
            </div>

            {/* Price */}
            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-400">Narxi</span>
              <div className="mt-1">
                <PriceDisplay
                  priceUzs={listing.priceUzs}
                  priceUsd={listing.priceUsd}
                  className="text-2xl font-black text-blue-500 dark:text-blue-600"
                />
              </div>
            </div>

            {/* Seller Info & Physical Store Location */}
            <div className="mt-6 rounded-lg border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-600 dark:bg-blue-800 dark:text-blue-200">
                  {(listing.seller.storeName || listing.seller.name)[0]?.toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center space-x-1.5">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {listing.seller.storeName || listing.seller.name}
                    </h4>
                    {listing.seller.isVerified && (
                      <span title="Tasdiqlangan do‘kon">
                        <ShieldCheck className="h-4 w-4 text-sky-500 shrink-0" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* macOS Style Mini-Map & Store Location (190px read-only) */}
              {(() => {
                const fb = getFallbackCoordinates(listing.seller.marketAddress || listing.seller.region);
                const lat = listing.seller.latitude ?? fb.lat;
                const lng = listing.seller.longitude ?? fb.lng;
                const storeTitle = listing.seller.storeName || listing.seller.name;
                const fullLocationText = [
                  listing.seller.marketName || listing.seller.marketAddress || fb.name,
                  listing.seller.marketRow,
                  listing.seller.shopNumber,
                  listing.seller.region,
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <div className="mt-3.5 space-y-2">
                    <div className="overflow-hidden rounded-[10px] border border-[#E5E5EA] bg-[#F5F5F7] shadow-xs">
                      {/* Mini-map 190px */}
                      <div className="relative h-[190px] w-full">
                        <PartsMap
                          center={[lat, lng]}
                          zoom={15}
                          readOnly
                          height={190}
                          markers={[
                            {
                              id: 'seller-shop',
                              lat,
                              lng,
                              title: storeTitle,
                              storeName: storeTitle,
                              priceText: '📍 Do‘kon',
                            },
                          ]}
                        />
                      </div>

                      {/* Location text description */}
                      <div className="p-2.5 bg-white border-t border-[#E5E5EA]">
                        <div className="flex items-start gap-2">
                          <MapPin className="h-3.5 w-3.5 text-[#007AFF] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#1D1D1F] truncate">
                              {fullLocationText}
                            </p>
                            <p className="text-[11px] text-[#8E8E93]">
                              {coordinateSourceLabel(listing.seller.coordinateSource)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Navigation Buttons: Yandex Maps & Google Maps */}
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`https://yandex.com/maps/?rtext=~${lat},${lng}&rtt=auto`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 rounded-full border border-[#D1D1D6] bg-white py-2 px-3 text-xs font-semibold text-[#1D1D1F] shadow-2xs hover:bg-[#F2F2F7] transition-all"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[#FF3B30]" />
                        <span className="truncate">Yandex Navigator’da ochish</span>
                        <ExternalLink className="h-3 w-3 text-[#8E8E93]" />
                      </a>

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 rounded-full border border-[#D1D1D6] bg-white py-2 px-3 text-xs font-semibold text-[#1D1D1F] shadow-2xs hover:bg-[#F2F2F7] transition-all"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#007AFF]" />
                        <span className="truncate">Google Maps’da yo‘nalish</span>
                        <ExternalLink className="h-3 w-3 text-[#8E8E93]" />
                      </a>
                    </div>
                  </div>
                );
              })()}

              {/* Action Buttons */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {listing.seller.phone ? (
                  <button
                    onClick={() => handleContactClick('phone')}
                    className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Qo‘ng‘iroq</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded-lg bg-slate-200 py-2.5 text-xs font-semibold text-slate-400 dark:bg-slate-800"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Tel yo‘q</span>
                  </button>
                )}

                {listing.seller.telegramUsername ? (
                  <button
                    onClick={() => handleContactClick('telegram')}
                    className="flex items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-sky-600 transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Telegram</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded-lg bg-slate-200 py-2.5 text-xs font-semibold text-slate-400 dark:bg-slate-800"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>TG yo‘q</span>
                  </button>
                )}
              </div>
            </div>

            {/* Request part link */}
            <div className="mt-4 rounded-lg border border-blue-50 bg-blue-50/50 p-4 text-center dark:border-blue-800/40 dark:bg-blue-950/20">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Boshqa qism kerakmi?
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Barcha sotuvchilarga bir zumda so‘rov yuborishingiz mumkin.
              </p>
              <Link
                href="/?requestModal=true"
                className="mt-2.5 inline-block text-xs font-bold text-blue-700 hover:underline dark:text-blue-500"
              >
                Qism bo‘yicha so‘rov qoldirish →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {isLightboxOpen && primaryImage && (
        <div
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="Yopish"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
          <div className="relative max-h-[85vh] max-w-4xl w-full h-[80vh]">
            <Image
              src={primaryImage}
              alt={listing.title}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
