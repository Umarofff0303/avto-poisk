'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  Navigation,
  Store,
  ExternalLink,
  ShieldCheck,
  Package,
  Layers,
  ChevronRight,
  Phone,
} from 'lucide-react';
import type { ListingItem } from '@/components/listings/ListingCard';
import { PartsMap, type MapMarkerItem } from '@/components/map/PartsMap';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';
import { PriceDisplay } from '@/components/ui/PriceDisplay';

export interface CatalogMapViewProps {
  listings: ListingItem[];
  userCoords?: { lat: number; lng: number } | null;
  selectedRegion?: string;
  onSelectListing?: (listing: ListingItem) => void;
}

export function CatalogMapView({
  listings,
  userCoords,
  selectedRegion,
}: CatalogMapViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(listings[0]?.id || null);

  // Transform listings into MapMarkerItems with fallback coordinates if missing
  const markers: MapMarkerItem[] = useMemo(() => {
    return listings.map((item) => {
      let lat = item.latitude ?? null;
      let lng = item.longitude ?? null;

      if (lat === null || lng === null) {
        const fallback = getFallbackCoordinates(item.marketAddress || item.region);
        lat = fallback.lat;
        lng = fallback.lng;
      }

      const priceFormatted =
        item.priceUzs > 0
          ? `${Math.round(item.priceUzs / 1000)}k so'm`
          : `$${item.priceUsd}`;

      return {
        id: item.id,
        lat,
        lng,
        title: item.title,
        priceText: priceFormatted,
        storeName: item.storeName || item.sellerName || 'Do‘kon',
        addressNote: item.marketAddress || item.region || 'O‘zbekiston',
        raw: item,
      };
    });
  }, [listings]);

  // Center coordinate determination
  const centerCoords: [number, number] = useMemo(() => {
    if (selectedId) {
      const selected = markers.find((m) => m.id === selectedId);
      if (selected) return [selected.lat, selected.lng];
    }
    if (userCoords) {
      return [userCoords.lat, userCoords.lng];
    }
    if (selectedRegion) {
      const fb = getFallbackCoordinates(selectedRegion);
      return [fb.lat, fb.lng];
    }
    if (markers.length > 0) {
      return [markers[0].lat, markers[0].lng];
    }
    return [41.2235, 69.2154]; // Tashkent Sergeli
  }, [selectedId, userCoords, selectedRegion, markers]);

  const activeListing = useMemo(() => {
    return listings.find((l) => l.id === selectedId) || listings[0] || null;
  }, [listings, selectedId]);

  return (
    <div className="overflow-hidden rounded-[10px] border border-[#E5E5EA] bg-white shadow-xs">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5EA] bg-[#F5F5F7] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-xs border border-[#E5E5EA] text-[#007AFF]">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-[#1D1D1F] flex items-center gap-1.5">
              <span>Apple Maps / macOS Split-View</span>
              <span className="rounded-full bg-[#007AFF]/10 px-2 py-0.5 text-[10px] font-bold text-[#007AFF]">
                {markers.length} ta lokatsiya
              </span>
            </h3>
            <p className="text-[11px] text-[#8E8E93]">
              Xaritadagi narx kapsulalari ustiga bosing yoki chapdagi e’lonlarni ko‘ring
            </p>
          </div>
        </div>

        {activeListing && (
          <div className="flex items-center gap-2">
            <a
              href={`https://yandex.com/maps/?pt=${activeListing.longitude || centerCoords[1]},${activeListing.latitude || centerCoords[0]}&z=16&l=map`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-full border border-[#D1D1D6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F] hover:bg-[#F2F2F7] transition-colors"
            >
              <span>Yandex Maps</span>
              <ExternalLink className="h-3 w-3 text-[#8E8E93]" />
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${activeListing.latitude || centerCoords[0]},${activeListing.longitude || centerCoords[1]}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-full border border-[#D1D1D6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D1D1F] hover:bg-[#F2F2F7] transition-colors"
            >
              <span>Google Maps</span>
              <ExternalLink className="h-3 w-3 text-[#8E8E93]" />
            </a>
          </div>
        )}
      </div>

      {/* Split-View Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
        {/* Left Side: Compact White Listings / Stores List */}
        <div className="order-2 lg:order-1 lg:col-span-5 xl:col-span-4 border-t lg:border-t-0 lg:border-r border-[#E5E5EA] flex flex-col max-h-[560px] bg-white">
          <div className="p-3 border-b border-[#E5E5EA] bg-[#FAFAFC] flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E8E93]">
              Mos ehtiyot qismlar ({listings.length})
            </span>
            <span className="text-[10px] text-[#8E8E93]">Tanlash uchun bosing</span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 divide-y divide-[#F2F2F7]">
            {listings.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`cursor-pointer rounded-[8px] p-2.5 transition-all ${
                    isSelected
                      ? 'bg-[#F2F2F7] ring-1 ring-[#007AFF]'
                      : 'hover:bg-[#FAFAFC]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Thumbnail */}
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[6px] bg-[#F5F5F7] border border-[#E5E5EA]">
                      {item.images?.[0] ? (
                        <Image
                          src={item.images[0]}
                          alt={item.title}
                          fill
                          className="object-cover"
                          sizes="64px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[#8E8E93]">
                          <Package size={20} />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="truncate text-xs font-bold text-[#1D1D1F]">
                          {item.title}
                        </h4>
                        <span className="shrink-0 rounded bg-[#E5E5EA] px-1.5 py-0.2 text-[9px] font-bold text-[#1D1D1F]">
                          {item.condition}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#8E8E93]">
                        <Store className="h-3 w-3 shrink-0 text-[#007AFF]" />
                        <span className="truncate">{item.storeName || item.sellerName || 'Sotuvchi'}</span>
                        {item.isVerified && (
                          <ShieldCheck className="h-3 w-3 text-[#007AFF] shrink-0" />
                        )}
                      </div>

                      <div className="mt-1 flex items-baseline justify-between">
                        <div className="font-mono tabular-nums text-xs font-bold text-[#1D1D1F]">
                          <PriceDisplay
                            priceUzs={item.priceUzs}
                            priceUsd={item.priceUsd}
                          />
                        </div>
                        <Link
                          href={`/listings/${item.id}`}
                          className="inline-flex items-center text-[10px] font-semibold text-[#007AFF] hover:underline"
                        >
                          Batafsil <ChevronRight className="h-2.5 w-2.5 ml-0.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: CartoDB Positron Light Map with macOS Price Capsules */}
        <div className="order-1 lg:order-2 lg:col-span-7 xl:col-span-8 relative min-h-[360px] lg:min-h-[560px] bg-[#F5F5F7]">
          <PartsMap
            markers={markers}
            center={centerCoords}
            zoom={14}
            selectedId={selectedId}
            onSelectMarker={(marker) => {
              setSelectedId(marker.id);
            }}
            height="100%"
          />

          {/* Active Marker Preview Card (Floating macOS HUD on Map) */}
          {activeListing && (
            <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-1000 rounded-[10px] border border-[#E5E5EA] bg-white/95 p-3 shadow-lg backdrop-blur-md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-[#1D1D1F] truncate">
                      {activeListing.title}
                    </span>
                    <span className="rounded bg-[#007AFF]/10 px-1.5 py-0.2 text-[9px] font-bold text-[#007AFF]">
                      {activeListing.condition}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#8E8E93] truncate">
                    📍 {activeListing.marketAddress || activeListing.region || 'Avtobozor'}
                  </p>
                  <div className="mt-1 font-mono tabular-nums text-xs font-bold text-[#1D1D1F]">
                    <PriceDisplay
                      priceUzs={activeListing.priceUzs}
                      priceUsd={activeListing.priceUsd}
                    />
                  </div>
                </div>

                <Link
                  href={`/listings/${activeListing.id}`}
                  className="shrink-0 rounded-full bg-[#007AFF] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0062CC] transition-colors"
                >
                  Ochish
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
