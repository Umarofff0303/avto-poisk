'use client';

import React, { useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { StoreLocationMapModal } from './StoreLocationMapModal';

export interface StoreLocationBadgeProps {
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
  className?: string;
  variant?: 'inline' | 'button' | 'card';
}

export function StoreLocationBadge({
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
  className = '',
  variant = 'inline',
}: StoreLocationBadgeProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const displayAddress = [
    marketName || marketAddress,
    marketRow,
    shopNumber,
  ]
    .filter(Boolean)
    .join(', ');

  if (!displayAddress && !region && !locationUrl) return null;

  return (
    <>
      {variant === 'inline' && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(true);
          }}
          title="Yandex Xaritasida do‘kon o‘rnini ko‘rish"
          className={`inline-flex items-center gap-1 text-[11px] font-medium text-[#EA580C] hover:text-[#C2410C] hover:underline ${className}`}
        >
          <MapPin className="h-3 w-3 shrink-0 text-[#EA580C]" />
          <span className="truncate">
            {distanceKm !== undefined && distanceKm !== null ? (
              <span className="font-bold text-[#EA580C] mr-1">{distanceKm} km •</span>
            ) : null}
            {displayAddress || region || 'Xaritada ko‘rish'}
          </span>
        </button>
      )}

      {variant === 'button' && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(true);
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-slate-50 transition-colors ${className}`}
        >
          <Navigation className="h-3.5 w-3.5 text-[#EA580C]" />
          <span>
            {distanceKm !== undefined && distanceKm !== null ? `${distanceKm} km • ` : ''}
            Yandex Xaritalar & Navigatsiya
          </span>
        </button>
      )}

      {variant === 'card' && (
        <div
          onClick={() => setIsModalOpen(true)}
          className={`cursor-pointer rounded-md border border-[#E2E8F0] bg-white p-3.5 transition-all hover:border-[#CBD5E1] hover:shadow-xs ${className}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-[#EA580C] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  {displayAddress || region || 'Do‘kon lokatsiyasi'}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  {distanceKm !== undefined && distanceKm !== null && (
                    <span className="inline-block rounded bg-orange-50 px-1.5 py-0.2 text-[10px] font-bold text-[#EA580C]">
                      {distanceKm} km yaqinda
                    </span>
                  )}
                  <span className="text-[11px] font-semibold text-[#EA580C] hover:underline">
                    Yandex Xaritada yaqinlashtirib ko‘rish →
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <StoreLocationMapModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        storeName={storeName}
        sellerId={sellerId}
        marketAddress={marketAddress}
        marketName={marketName}
        marketRow={marketRow}
        shopNumber={shopNumber}
        locationUrl={locationUrl}
        latitude={latitude}
        longitude={longitude}
        region={region}
        distanceKm={distanceKm}
      />
    </>
  );
}
