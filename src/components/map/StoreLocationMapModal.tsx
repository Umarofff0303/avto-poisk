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
      navigator.clipboard.writeText(`${lat}, ${lng}`);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 2000);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto w-full max-w-2xl overflow-hidden rounded-md border border-[#E5E5EA] bg-white shadow-lg max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E5EA] px-4 py-3 bg-[#F4F5F7]">
          <div className="flex items-center gap-2.5">
            <div className="rounded border border-[#E5E5EA] bg-white p-1.5 text-[#007AFF]">
              <Store className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-[#1D1D1F] truncate max-w-[260px] sm:max-w-md">
                  {storeName}
                </h3>
                <span title="Tasdiqlangan do‘kon">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                </span>
              </div>
              <p className="text-[11px] text-[#86868B]">
                Yandex Xaritalar bo‘yicha aniq joylashuv
                {distanceKm !== undefined && distanceKm !== null && (
                  <span className="ml-1 font-bold text-[#007AFF]">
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
            className="rounded p-1 text-[#86868B] hover:bg-slate-200 hover:text-[#1D1D1F] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1">
          {/* Yandex Map View */}
          <div className="relative aspect-16/10 w-full overflow-hidden bg-slate-100 border-b border-[#E5E5EA]">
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
                <div className="rounded-full bg-slate-200 p-3 text-[#007AFF]">
                  <MapPin className="h-7 w-7" />
                </div>
                <h4 className="mt-2 text-sm font-bold text-[#1D1D1F]">
                  {marketName || 'Avtomobil bozori'}
                </h4>
                <p className="mt-1 text-xs text-[#86868B] max-w-sm">
                  {fullAddress || 'Do‘konning manzili belgilangan'}
                </p>
              </div>
            )}

            {/* Yandex Brand Overlay */}
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded bg-white/95 px-2 py-1 text-[11px] font-semibold text-[#1D1D1F] shadow-xs border border-[#E5E5EA]">
              <Layers className="h-3 w-3 text-[#007AFF]" />
              <span>Yandex Xaritalar 1:1</span>
            </div>

            {/* In-Map Zoom Controls */}
            {hasCoordinates && (
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleZoom(1)}
                  title="Yaqinlashtirish (Do‘kon / Bino darajasi)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white text-[#1D1D1F] shadow-xs hover:bg-slate-50 font-bold"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoom(-1)}
                  title="Uzoqlashtirish (Bozor / Hudud darajasi)"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white text-[#1D1D1F] shadow-xs hover:bg-slate-50 font-bold"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <a
                  href={navUrls?.yandexUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="To‘liq ekranda Yandex Maps’da ochish"
                  className="flex h-7 w-7 items-center justify-center rounded border border-[#E5E5EA] bg-white text-[#1D1D1F] shadow-xs hover:bg-slate-50"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            {/* Zoom Indicator */}
            {hasCoordinates && (
              <div className="absolute bottom-2 left-2.5 rounded bg-white/90 px-2 py-0.5 text-[10px] font-mono font-medium text-[#86868B] border border-[#E5E5EA]">
                Masshtab: {zoomLevel === 19 ? 'Do‘kon (19x)' : zoomLevel === 17 ? 'Qator/Bozor (17x)' : `${zoomLevel}x`}
              </div>
            )}
          </div>

          {/* Details & Location Info */}
          <div className="p-4 space-y-4">
            {/* Address Banner */}
            <div className="rounded border border-[#E5E5EA] bg-[#F4F5F7] p-3">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#007AFF] shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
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
                  className="flex items-center justify-center gap-2 rounded bg-[#007AFF] py-2.5 px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0062CC] active:scale-98"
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
                  className="flex items-center justify-center gap-2 rounded border border-[#E5E5EA] bg-white py-2.5 px-4 text-xs font-semibold text-[#1D1D1F] hover:border-[#D1D1D6] hover:bg-slate-50 transition-colors"
                >
                  <Compass className="h-4 w-4 text-[#86868B]" />
                  <span>Google Xaritalar</span>
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </div>
            </div>

            {/* "Nimalar ilinadi" - Available Parts in This Store */}
            {storeListings.length > 0 && (
              <div className="border-t border-[#E5E5EA] pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1D1D1F] flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-[#007AFF]" />
                    Ushbu do‘konda mavjud zapchastlar ({storeListings.length})
                  </span>
                  {sellerId && (
                    <Link
                      href={`/?sellerId=${encodeURIComponent(sellerId)}`}
                      onClick={onClose}
                      className="text-[11px] font-semibold text-[#007AFF] hover:underline"
                    >
                      Barchasini ko‘rish →
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {storeListings.map((part) => (
                    <Link
                      key={part.id}
                      href={`/listings/${part.id}`}
                      onClick={onClose}
                      className="group rounded border border-[#E5E5EA] bg-white p-2 hover:border-[#D1D1D6] hover:shadow-xs transition-all flex flex-col"
                    >
                      <div className="relative aspect-4/3 w-full overflow-hidden rounded bg-slate-100">
                        {part.images?.[0] ? (
                          <Image
                            src={part.images[0]}
                            alt={part.title}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-200"
                            sizes="(max-width: 640px) 45vw, 180px"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-300">
                            <Package size={20} />
                          </div>
                        )}
                        <span className="absolute top-1 left-1 rounded bg-[#1D1D1F]/80 px-1 py-0.2 text-[9px] font-bold text-white">
                          {part.condition}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-col justify-between flex-1">
                        <div className="text-[11px] font-semibold text-[#1D1D1F] line-clamp-1 group-hover:text-[#007AFF]">
                          {part.title}
                        </div>
                        {part.oemNumber && (
                          <div className="font-mono text-[9px] text-[#86868B] truncate">
                            OEM: {part.oemNumber}
                          </div>
                        )}
                        <div className="mt-1 font-mono tabular-nums text-xs font-bold text-[#1D1D1F]">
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
                  className="inline-flex items-center gap-1 font-semibold text-[#007AFF] hover:underline"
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