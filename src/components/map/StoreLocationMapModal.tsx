'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  X,
  ExternalLink,
  Copy,
  Check,
  Navigation,
  Compass,
  Store,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Package,
  ShieldCheck,
  Phone,
} from 'lucide-react';
import { getMapNavigationUrls, parseCoordinatesFromInput } from '@/lib/geo-map';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { PartImagePlaceholder } from '@/components/listings/PartImagePlaceholder';
import { requiresUnoptimizedImage } from '@/lib/image-variants';
import { toast } from 'sonner';

export interface StoreLocationMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName: string;
  sellerId?: string | null;
  marketAddress?: string | null;
  marketName?: string | null;
  marketRow?: string | null;
  shopNumber?: string | null;
  locationUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  region?: string | null;
  distanceKm?: number | null;
  sellerPhone?: string | null;
}

interface StorePartItem {
  id: string;
  title: string;
  oemNumber?: string;
  priceUsd: number;
  priceUzs: number;
  currency?: 'UZS' | 'USD';
  condition: string;
  images: string[];
}

export function StoreLocationMapModal({
  isOpen,
  onClose,
  storeName,
  sellerId,
  marketAddress,
  marketName,
  marketRow,
  shopNumber,
  locationUrl,
  latitude,
  longitude,
  region,
  distanceKm,
  sellerPhone,
}: StoreLocationMapModalProps) {
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(17);
  const [storeListings, setStoreListings] = useState<StorePartItem[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);

  // Resolve coordinates
  let lat = latitude;
  let lng = longitude;

  if (!lat || !lng) {
    const parsed = parseCoordinatesFromInput(locationUrl, marketAddress || marketName || region);
    if (parsed) {
      lat = parsed.lat;
      lng = parsed.lng;
    }
  }

  const hasCoordinates =
    typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng);

  const navUrls = hasCoordinates
    ? getMapNavigationUrls({ lat: lat!, lng: lng!, title: storeName, zoom: zoomLevel })
    : null;

  // Fetch what's available in this store ("Nimalar ilinadi")
  useEffect(() => {
    if (!isOpen || !sellerId) return;

    let isMounted = true;
    async function loadStoreListings() {
      try {
        setLoadingListings(true);
        const res = await fetch(`/api/listings?sellerId=${encodeURIComponent(sellerId!)}&limit=6`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data.listings)) {
            setStoreListings(data.listings);
          }
        }
      } catch (err) {
        console.error('Do‘kon e’lonlarini yuklashda xatolik:', err);
      } finally {
        if (isMounted) setLoadingListings(false);
      }
    }

    loadStoreListings();
    return () => {
      isMounted = false;
    };
  }, [isOpen, sellerId]);

  if (!isOpen) return null;

  const handleCopyCoordinates = () => {
    if (hasCoordinates) {
      navigator.clipboard?.writeText(`${lat}, ${lng}`).then(() => {
        setCopiedCoords(true);
        toast.success('Koordinatalar nusxalandi');
        setTimeout(() => setCopiedCoords(false), 2000);
      }).catch(() => toast.error('Koordinatani nusxalab bo‘lmadi'));
    }
  };

  const fullAddress = [
    marketName || marketAddress,
    marketRow,
    shopNumber,
    region,
  ]
    .filter(Boolean)
    .join(', ');

  const handleZoom = (delta: number) => {
    setZoomLevel((prev) => Math.min(19, Math.max(14, prev + delta)));
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[#E5E5EA] bg-white shadow-lg"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E5EA] bg-[#F5F5F7] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded border border-[#E5E5EA] bg-white p-1.5 text-[var(--accent)]">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="max-w-[260px] truncate text-sm font-bold text-[#1D1D1F] sm:max-w-md">
                  {storeName}
                </h3>
                <span title="Tasdiqlangan do‘kon">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                </span>
              </div>
              <p className="text-[11px] text-[#86868B]">
                Yandex Xaritalar bo‘yicha aniq joylashuv
                {distanceKm !== undefined && distanceKm !== null && (
                  <span className="ml-1 font-mono font-bold tabular-nums text-[var(--accent)]">
                    • {distanceKm} km yaqiningizda
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="rounded p-1 text-[#86868B] hover:bg-slate-200 hover:text-[#1D1D1F]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Yandex Map View */}
          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#E5E5EA] bg-slate-100">
            {hasCoordinates && navUrls?.yandexWidgetUrl ? (
              <iframe
                title={`Yandex Xaritada: ${storeName}`}
                src={navUrls.yandexWidgetUrl}
                className="h-full w-full border-0"
                loading="lazy"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <div className="rounded-md bg-slate-200 p-3 text-[var(--accent)]">
                  <MapPin className="h-7 w-7" />
                </div>
                <h4 className="mt-2 text-sm font-bold text-[#1D1D1F]">
                  {marketName || 'Avtomobil bozori'}
                </h4>
                <p className="mt-1 max-w-sm text-xs text-[#86868B]">
                  {fullAddress || 'Do‘konning manzili belgilangan'}
                </p>
              </div>
            )}

            {/* Yandex Brand Overlay */}
            <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded border border-[#E5E5EA] bg-white/95 px-2 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-sm">
              <Layers className="h-3 w-3 text-[var(--accent)]" />
              <span>Yandex Xaritalar 1:1</span>
            </div>

            {/* In-Map Zoom Controls */}
            {hasCoordinates && (
              <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleZoom(1)}
                  title="Yaqinlashtirish (Do‘kon / Bino darajasi)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white font-bold text-[#1D1D1F] shadow-sm hover:bg-slate-50"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom(-1)}
                  title="Uzoqlashtirish (Bozor / Hudud darajasi)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white font-bold text-[#1D1D1F] shadow-sm hover:bg-slate-50"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <a
                  href={navUrls?.yandexUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="To‘liq ekranda Yandex Maps’da ochish"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white text-[#1D1D1F] shadow-sm hover:bg-slate-50"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {/* Zoom Indicator */}
            {hasCoordinates && (
              <div className="absolute bottom-2 left-2.5 rounded border border-[#E5E5EA] bg-white/90 px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#86868B]">
                Masshtab: {zoomLevel === 19 ? 'Do‘kon (19x)' : zoomLevel === 17 ? 'Qator/Bozor (17x)' : `${zoomLevel}x`}
              </div>
            )}
          </div>

          {/* Details & Location Info */}
          <div className="space-y-4 p-4">
            {/* Address Banner */}
            <div className="rounded border border-[#E5E5EA] bg-[#F5F5F7] p-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-[#1D1D1F]">
                    {fullAddress || 'Manzil ko‘rsatilmagan'}
                  </div>
                  {(marketRow || shopNumber) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {marketRow && (
                        <span className="rounded border border-[#D1D1D6] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D1D1F]">
                          Qator: {marketRow}
                        </span>
                      )}
                      {shopNumber && (
                        <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                          Do‘kon: {shopNumber}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick 1-Click Navigation Actions */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#86868B]">
                Marshrut chizish va borish:
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={
                    navUrls?.yandexRouteUrl ||
                    `https://yandex.uz/maps/?text=${encodeURIComponent(fullAddress || storeName)}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[var(--accent-hover)]"
                >
                  <Navigation className="h-4 w-4" />
                  <span>Yandex Go / Navigator</span>
                  <ExternalLink className="h-3 w-3 opacity-80" />
                </a>

                <a
                  href={
                    navUrls?.googleUrl ||
                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      fullAddress || storeName
                    )}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded border border-[#E5E5EA] bg-white px-4 py-2.5 text-xs font-semibold text-[#1D1D1F] hover:border-[#D1D1D6] hover:bg-slate-50"
                >
                  <Compass className="h-4 w-4 text-[#86868B]" />
                  <span>Google Xaritalar</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </div>
            </div>

            {/* "Nimalar ilinadi" - Available Parts in This Store */}
            {storeListings.length > 0 && (
              <div className="space-y-2 border-t border-[#E5E5EA] pt-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#1D1D1F]">
                    <Package className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Ushbu do‘konda mavjud zapchastlar ({storeListings.length})
                  </span>
                  {sellerId && (
                    <Link
                      href={`/?sellerId=${encodeURIComponent(sellerId)}`}
                      onClick={onClose}
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline"
                    >
                      Barchasini ko‘rish →
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {storeListings.map((part) => (
                    <Link
                      key={part.id}
                      href={`/listings/${part.id}`}
                      onClick={onClose}
                      className="group flex flex-col rounded border border-[#E5E5EA] bg-white p-2 hover:border-[#D1D1D6] hover:shadow-sm"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded bg-slate-100">
                        {part.images?.[0] ? (
                          <Image
                            src={part.images[0]}
                            alt={part.title}
                            fill
                            unoptimized={requiresUnoptimizedImage(part.images[0])}
                            className="object-cover"
                            sizes="(max-width: 640px) 45vw, 180px"
                          />
                        ) : (
                          <PartImagePlaceholder
                            category={(part as { category?: string | null }).category}
                            title={part.title}
                            size="sm"
                          />
                        )}
                        <span className="absolute left-1 top-1 rounded bg-[#1D1D1F]/80 px-1 py-0.5 text-[9px] font-bold text-white">
                          {part.condition}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-1 flex-col justify-between">
                        <div className="line-clamp-1 text-[11px] font-semibold text-[#1D1D1F] group-hover:text-[var(--accent)]">
                          {part.title}
                        </div>
                        {part.oemNumber && (
                          <div className="truncate font-mono text-[9px] tabular-nums text-[#86868B]">
                            OEM: {part.oemNumber}
                          </div>
                        )}
                        <div className="mt-1 font-mono text-xs font-bold tabular-nums text-[#1D1D1F]">
                          <PriceDisplay
                            priceUzs={part.priceUzs}
                            priceUsd={part.priceUsd}
                          />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Coordinates & Copy */}
            {hasCoordinates && (
              <div className="flex items-center justify-between border-t border-[#E5E5EA] pt-2.5 text-xs text-[#86868B]">
                <span className="font-mono tabular-nums text-[11px]">
                  GPS: {lat?.toFixed(5)}, {lng?.toFixed(5)}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCoordinates}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline"
                >
                  {copiedCoords ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Nusxalandi!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Koordinatalarni nusxalash</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
