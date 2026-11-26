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
          className={`inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] hover:underline ${className}`}
        >
          <MapPin className="h-3 w-3 shrink-0 text-[var(--accent)]" />
          <span className="truncate">
            {distanceKm !== undefined && distanceKm !== null ? (
              <span className="mr-1 font-mono font-bold tabular-nums text-[var(--accent)]">{distanceKm} km •</span>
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
          className={`inline-flex items-center justify-center gap-1.5 rounded border border-[#E5E5EA] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] hover:border-[#D1D1D6] hover:bg-slate-50 ${className}`}
        >
          <Navigation className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>
            {distanceKm !== undefined && distanceKm !== null ? `${distanceKm} km • ` : ''}
            Yandex Xaritalar & Navigatsiya
          </span>
        </button>
      )}

      {variant === 'card' && (
        <div
          onClick={() => setIsModalOpen(true)}
          className={`cursor-pointer rounded-md border border-[#E5E5EA] bg-white p-3.5 hover:border-[#D1D1D6] hover:shadow-sm ${className}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
              <div>
                <div className="text-xs font-bold text-[#1D1D1F]">
                  {displayAddress || region || 'Do‘kon lokatsiyasi'}
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  {distanceKm !== undefined && distanceKm !== null && (
                    <span className="inline-block rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[var(--accent)]">
                      {distanceKm} km yaqinda
                    </span>
                  )}
                  <span className="text-[11px] font-semibold text-[var(--accent)] hover:underline">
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
