'use client';

import React, { useState, useEffect, useRef } from 'react';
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
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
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
import { Compass, Map as MapIcon, Navigation } from 'lucide-react';
import { coordinateSourceLabel, type CoordinateSource } from '@/lib/coordinate-source';
import { resolveStoreYandexUrl } from '@/lib/geo-map';
import { getOriginalUploadUrl, requiresUnoptimizedImage } from '@/lib/image-variants';
import { PartListButton } from '@/components/listings/PartListButton';
import { PartImagePlaceholder } from '@/components/listings/PartImagePlaceholder';
import { LISTING_CONDITIONS, sellerTelegramLink, type ListingCondition } from '@/lib/catalog';
import { useCurrency } from '@/context/CurrencyContext';
import { telegramWebApp } from '@/context/TelegramContext';
import { buildRequestBridgeHref } from '@/lib/catalog-url-state';
import { formatListingFreshness } from '@/lib/listing-freshness';
import { toast } from 'sonner';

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
  updatedAt?: string | null;
  sellerLastActiveAt?: string | null;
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
  const { formatPrice } = useCurrency();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });
  const [originalImageFailed, setOriginalImageFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOem, setCopiedOem] = useState(false);
  const [copiedStoreLink, setCopiedStoreLink] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);

  useEffect(() => {
    setOriginalImageFailed(false);
    setZoomLevel(1);
    setPanOffset({ x: 0, y: 0 });
  }, [selectedImageIndex, listing?.id, isLightboxOpen]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const totalImages = listing?.images?.length ?? 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (event.key === 'ArrowRight' && totalImages > 1) {
        setSelectedImageIndex((prev) => (prev + 1) % totalImages);
      } else if (event.key === 'ArrowLeft' && totalImages > 1) {
        setSelectedImageIndex((prev) => (prev - 1 + totalImages) % totalImages);
      } else if (event.key === '+' || event.key === '=') {
        setZoomLevel((prev) => Math.min(3.5, Number((prev + 0.5).toFixed(2))));
      } else if (event.key === '-') {
        setZoomLevel((prev) => {
          const next = Math.max(1, Number((prev - 0.5).toFixed(2)));
          if (next === 1) setPanOffset({ x: 0, y: 0 });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen, listing?.images?.length]);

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
      navigator.clipboard?.writeText(listing.oemNumber).then(() => {
        setCopiedOem(true);
        triggerHaptic('success');
        toast.success('OEM kodi nusxalandi');
        setTimeout(() => setCopiedOem(false), 2000);
      }).catch(() => toast.error('OEM kodini nusxalab bo‘lmadi'));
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
    } else if (channel === 'telegram') {
      const link = sellerTelegramLink(
        listing.seller,
        listing.title,
        listing.oemNumber,
        formatPrice(listing.priceUzs, listing.priceUsd)
      );
      if (!link) {
        toast.error('Sotuvchining Telegram manzili ko‘rsatilmagan.');
        return;
      }
      const tg = telegramWebApp();
      if (tg?.initData && tg.openTelegramLink) {
        tg.openTelegramLink(link);
      } else {
        window.open(link, '_blank', 'noopener,noreferrer');
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  if (errorMsg || !listing) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h2 className="mt-3 text-lg font-bold text-[var(--foreground)]">
          E‘lon topilmadi
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {errorMsg || 'Ushbu e‘lon mavjud emas yoki sotuvchi tomonidan o‘chirilgan.'}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Bosh sahifaga qaytish</span>
        </Link>
      </div>
    );
  }

  const primaryImage = listing.images?.[selectedImageIndex] || listing.images?.[0];
  const originalImage = primaryImage ? getOriginalUploadUrl(primaryImage) : null;
  const lightboxImage = originalImage && !originalImageFailed ? originalImage : primaryImage;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      {/* Back button */}
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Orqaga</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-slate-500">
          {(() => {
            const freshness = formatListingFreshness(listing.updatedAt, listing.sellerLastActiveAt);
            if (!freshness) return null;
            return (
              <span
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-sans text-[11px] font-semibold ${
                  freshness.isRecent
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : freshness.isStale
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {freshness.isRecent && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
                <span>{freshness.label}</span>
              </span>
            );
          })()}
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5" />
            <span>{listing.contactClicks} marta ko‘rildi</span>
          </span>
        </div>
      </div>

      {listing.status === 'SOLD' && (
        <div className="mb-6 flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-50 p-4 text-xs font-bold text-amber-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>Ushbu ehtiyot qismi sotilgan va hozirda omborda mavjud emas.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Gallery Column (7 cols) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-[var(--border)] bg-[#F5F5F7]">
            {primaryImage ? (
              <Image
                src={primaryImage}
                alt={listing.title}
                fill
                unoptimized={requiresUnoptimizedImage(primaryImage)}
                priority
                quality={95}
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="cursor-zoom-in object-contain p-2"
                onClick={() => setIsLightboxOpen(true)}
              />
            ) : (
              <PartImagePlaceholder
                category={listing.category}
                title={listing.title}
                size="lg"
              />
            )}

            {primaryImage && (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                aria-label="Rasmni to‘liq hajmda yaqinlashtirib ko‘rish"
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded bg-[#1D1D1F]/80 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-[#1D1D1F]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Yaqinlashtirish</span>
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
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 ${
                    selectedImageIndex === idx
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
                      : 'border-[var(--border)] opacity-60 hover:opacity-100'
                  }`}
                >
                  <Image
                    src={img}
                    alt={`${listing.title} ${idx + 1}`}
                    fill
                    unoptimized={requiresUnoptimizedImage(img)}
                    sizes="64px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Compatible cars */}
          <div className="rounded-md border border-[var(--border)] bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--foreground)]">
                <Car className="h-4 w-4 text-[var(--accent)]" />
                <span>Mos keluvchi avtomobillar</span>
              </h3>
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Aniq moslik
                </span>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {listing.compatibleModels && listing.compatibleModels.length > 0 ? (
                listing.compatibleModels.map((cm) => (
                  <span
                    key={cm.id}
                    className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-hover)]"
                  >
                    <Check className="h-3 w-3 text-[var(--accent)]" />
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
            <div className="rounded-md border border-[var(--border)] bg-white p-5">
              <h3 className="text-sm font-bold text-[var(--foreground)]">
                Tavsif
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                {listing.description}
              </p>
            </div>
          )}
        </div>

        {/* Info & Seller Column (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
            {/* Category */}
            {listing.category && (
              <div className="inline-flex items-center gap-1.5 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                <Tag className="h-3 w-3" />
                <span>{listing.category}</span>
              </div>
            )}

            {/* Title */}
            <h1 className="mt-3 text-xl font-black text-[var(--foreground)]">
              {listing.title}
            </h1>

            {/* OEM Number with copy button */}
            {listing.oemNumber && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-slate-500">OEM:</span>
                <button
                  type="button"
                  onClick={handleCopyOem}
                  title="OEM kodini nusxalash"
                  aria-label="OEM kodini nusxalash"
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] bg-[#F5F5F7] px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-700 hover:bg-slate-100"
                >
                  <span>{listing.oemNumber}</span>
                  {copiedOem ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3 text-slate-400" />
                  )}
                </button>
              </div>
            )}

            {/* Condition badge */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-xs text-slate-500">Holati:</span>
              <span
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 text-xs font-bold ${
                  LISTING_CONDITIONS[listing.condition as ListingCondition]?.tone ||
                  'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  {listing.condition === 'NEW'
                    ? 'Yangi mahsulot'
                    : listing.condition === 'ORIGINAL'
                    ? 'Original OEM/GM'
                    : listing.condition === 'USED'
                    ? 'Ishlatilgan (B/U)'
                    : 'Analog / Dublikat'}
                </span>
              </span>
            </div>

            {/* Price */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <span className="text-xs font-semibold text-slate-500">Narxi</span>
              <div className="mt-1">
                <PriceDisplay
                  priceUzs={listing.priceUzs}
                  priceUsd={listing.priceUsd}
                  showSecondary
                  className="font-mono text-2xl font-black tabular-nums text-[var(--accent)]"
                  secondaryClassName="ml-2 font-mono text-xs tabular-nums text-[#86868B]"
                />
              </div>
            </div>

            {/* Seller Info & Physical Store Location */}
            <div className="mt-6 rounded-md border border-[var(--border)] bg-[#F5F5F7]/60 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[var(--accent-soft)] font-bold text-[var(--accent)]">
                  {(listing.seller.storeName || listing.seller.name)[0]?.toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center space-x-1.5">
                    <h4 className="text-sm font-bold text-[var(--foreground)]">
                      {listing.seller.storeName || listing.seller.name}
                    </h4>
                    {listing.seller.isVerified && (
                      <span title="Tasdiqlangan do‘kon">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Mini-Map & Store Location (190px read-only) */}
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

                const yandexDirectUrl =
                  resolveStoreYandexUrl({
                    locationUrl: listing.seller.locationUrl,
                    latitude: lat,
                    longitude: lng,
                    title: storeTitle,
                  }) || `https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map&text=${encodeURIComponent(storeTitle)}`;

                const handleCopyStoreLink = async () => {
                  try {
                    await navigator.clipboard?.writeText(yandexDirectUrl);
                    setCopiedStoreLink(true);
                    toast.success('Yandex Maps havolasi nusxalandi!');
                    setTimeout(() => setCopiedStoreLink(false), 2000);
                  } catch {
                    toast.error('Havolani nusxalab bo‘lmadi');
                  }
                };

                return (
                  <div className="mt-3.5 space-y-2.5">
                    <div className="overflow-hidden rounded-md border border-[#E5E5EA] bg-[#F5F5F7] shadow-sm">
                      <div className="bg-white p-3">
                        <div className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#1D1D1F]">
                              {fullLocationText}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#86868B]">
                              {coordinateSourceLabel(listing.seller.coordinateSource)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center gap-2 rounded border border-[#E5E5EA] bg-[#F5F5F7] px-2.5 py-1.5">
                          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#86868B]">
                            {yandexDirectUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyStoreLink()}
                            className="inline-flex shrink-0 items-center gap-1 rounded border border-[#D1D1D6] bg-white px-2.5 py-1 text-[11px] font-bold text-[#1D1D1F] hover:bg-slate-50"
                          >
                            {copiedStoreLink ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                                <span>Nusxalandi</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3 text-[#86868B]" aria-hidden="true" />
                                <span>Nusxalash</span>
                              </>
                            )}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowMiniMap((v) => !v)}
                          className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                        >
                          <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{showMiniMap ? 'Xaritani yopish' : 'Bepul xaritada ko‘rish (OSM)'}</span>
                        </button>
                      </div>

                      {showMiniMap && (
                        <div className="relative h-[190px] w-full border-t border-[#E5E5EA]">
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
                                priceText: 'Do‘kon',
                                coordinateSource: listing.seller.coordinateSource,
                              },
                            ]}
                          />
                        </div>
                      )}
                    </div>

                    {/* Direct Yandex Maps & Navigation Buttons */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <a
                        href={yandexDirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-10 items-center justify-center gap-1.5 rounded bg-[var(--accent)] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
                      >
                        <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="truncate">Yandex Maps’da ochish</span>
                        <ExternalLink className="h-3 w-3 opacity-80" aria-hidden="true" />
                      </a>

                      <a
                        href={`https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-10 items-center justify-center gap-1.5 rounded border border-[#D1D1D6] bg-white px-3 py-2 text-xs font-semibold text-[#1D1D1F] shadow-sm hover:bg-slate-50"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#FF3B30]" aria-hidden="true" />
                        <span className="truncate">Yandex Navigator (Yo‘nalish)</span>
                        <ExternalLink className="h-3 w-3 text-[#86868B]" aria-hidden="true" />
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
                    className="flex items-center justify-center gap-2 rounded border border-[var(--accent)] bg-[var(--accent)] py-2.5 text-xs font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Qo‘ng‘iroq</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-400"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>Tel yo‘q</span>
                  </button>
                )}

                {listing.seller.telegramUsername ? (
                  <button
                    onClick={() => handleContactClick('telegram')}
                    className="flex items-center justify-center gap-2 rounded border border-[var(--border)] bg-white py-2.5 text-xs font-semibold text-[var(--foreground)] hover:border-[var(--border-hover)] hover:bg-slate-50"
                  >
                    <Send className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Telegram</span>
                  </button>
                ) : (
                  <button
                    disabled
                    className="flex items-center justify-center gap-2 rounded border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>TG yo‘q</span>
                  </button>
                )}
              </div>
              <PartListButton
                className="mt-2 w-full py-2.5 text-xs"
                part={{
                  id: listing.id,
                  title: listing.title,
                  category: listing.category,
                  oemNumber: listing.oemNumber,
                  condition: listing.condition,
                  priceUzs: listing.priceUzs,
                  priceUsd: listing.priceUsd,
                  images: listing.images || [],
                  carModels: listing.compatibleModels?.map((model) => `${model.brandName} ${model.name}`),
                }}
              />
            </div>

            {/* Request part link */}
            <div className="mt-4 rounded-md border border-blue-100 bg-[var(--accent-soft)] p-4 text-center">
              <p className="text-xs font-semibold text-[var(--foreground)]">
                Boshqa qism kerakmi?
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Barcha sotuvchilarga bir zumda so‘rov yuborishingiz mumkin.
              </p>
              <Link
                href={buildRequestBridgeHref({
                  modelId: listing.compatibleModels?.[0]?.id,
                })}
                className="mt-2.5 inline-block text-xs font-bold text-[var(--accent)] hover:underline"
              >
                Qism bo‘yicha so‘rov qoldirish →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Zoom Lightbox Modal */}
      {isLightboxOpen && primaryImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Rasmni kattalashtirib ko‘rish"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 p-3 backdrop-blur-sm sm:p-5"
        >
          {/* Top Zoom Controls Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-2 text-white"
          >
            <div className="font-mono text-xs tabular-nums text-white/80">
              {listing.images.length > 1
                ? `${selectedImageIndex + 1} / ${listing.images.length}`
                : listing.title}
            </div>

            <div className="flex items-center gap-1.5 rounded-md border border-white/15 bg-white/10 p-1">
              <button
                type="button"
                onClick={() => {
                  setZoomLevel((prev) => {
                    const next = Math.max(1, Number((prev - 0.5).toFixed(2)));
                    if (next === 1) setPanOffset({ x: 0, y: 0 });
                    return next;
                  });
                }}
                disabled={zoomLevel <= 1}
                aria-label="Kichiklashtirish"
                className="rounded p-1.5 text-white hover:bg-white/15 disabled:opacity-35"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[46px] text-center font-mono text-xs font-semibold tabular-nums">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setZoomLevel((prev) => Math.min(3.5, Number((prev + 0.5).toFixed(2))))
                }
                disabled={zoomLevel >= 3.5}
                aria-label="Yaqinlashtirish"
                className="rounded p-1.5 text-white hover:bg-white/15 disabled:opacity-35"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(1);
                  setPanOffset({ x: 0, y: 0 });
                }}
                disabled={zoomLevel === 1 && panOffset.x === 0 && panOffset.y === 0}
                aria-label="Asl o‘lcham"
                title="Asl o‘lcham"
                className="rounded p-1.5 text-white hover:bg-white/15 disabled:opacity-35"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Yopish"
              className="rounded-md bg-white/10 p-2 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Interactive Zoomable & Pannable Image Viewport */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            {listing.images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImageIndex(
                    (prev) => (prev - 1 + listing.images.length) % listing.images.length
                  );
                }}
                aria-label="Oldingi rasm"
                className="absolute left-2 z-20 rounded-md bg-black/60 p-2.5 text-white hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <div
              onClick={(e) => {
                e.stopPropagation();
                if (dragRef.current.moved) {
                  dragRef.current.moved = false;
                  return;
                }
                if (zoomLevel === 1) {
                  setZoomLevel(2);
                } else {
                  setZoomLevel(1);
                  setPanOffset({ x: 0, y: 0 });
                }
              }}
              onWheel={(e) => {
                e.stopPropagation();
                if (e.deltaY < 0) {
                  setZoomLevel((prev) => Math.min(3.5, Number((prev + 0.5).toFixed(2))));
                } else {
                  setZoomLevel((prev) => {
                    const next = Math.max(1, Number((prev - 0.5).toFixed(2)));
                    if (next === 1) setPanOffset({ x: 0, y: 0 });
                    return next;
                  });
                }
              }}
              onPointerDown={(e) => {
                if (zoomLevel <= 1) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: panOffset.x,
                  originY: panOffset.y,
                  moved: false,
                };
                setIsDragging(true);
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.startX;
                const dy = e.clientY - dragRef.current.startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
                  dragRef.current.moved = true;
                }
                setPanOffset({
                  x: dragRef.current.originX + dx,
                  y: dragRef.current.originY + dy,
                });
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
                setIsDragging(false);
              }}
              onPointerCancel={() => {
                dragRef.current.active = false;
                setIsDragging(false);
              }}
              style={{
                transform: `translate3d(${panOffset.x}px, ${panOffset.y}px, 0) scale(${zoomLevel})`,
              }}
              className={`relative h-[76vh] w-full max-w-5xl select-none touch-none ${
                zoomLevel > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              } ${isDragging ? '' : 'transition-transform duration-150 ease-out'}`}
            >
              <Image
                src={lightboxImage || primaryImage}
                alt={listing.title}
                fill
                sizes="95vw"
                draggable={false}
                className="object-contain"
                unoptimized={
                  Boolean(originalImage && !originalImageFailed) ||
                  requiresUnoptimizedImage(lightboxImage || primaryImage)
                }
                onError={() => setOriginalImageFailed(true)}
              />
            </div>

            {listing.images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImageIndex((prev) => (prev + 1) % listing.images.length);
                }}
                aria-label="Keyingi rasm"
                className="absolute right-2 z-20 rounded-md bg-black/60 p-2.5 text-white hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          <p className="text-center text-[11px] text-white/60">
            Yaqinlashtirish uchun rasmga bosing yoki g‘ildirakni aylantiring · kattalashtirilganda suring
          </p>
        </div>
      )}
    </div>
  );
}
