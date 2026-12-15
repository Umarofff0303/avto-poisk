'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Link2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  UZBEKISTAN_AUTO_MARKETS,
  buildYandexLocationUrl,
  findNearestMarket,
  isValidLatLng,
  parseCoordinatesFromInput,
  resolveStoreYandexUrl,
} from '@/lib/geo-map';
import { LocationPickerMap } from './LocationPickerMap';

export interface StoreLocationValue {
  lat?: number | null;
  lng?: number | null;
  locationUrl?: string | null;
}

export interface StoreLocationLinkBuilderProps {
  value: StoreLocationValue;
  storeTitle?: string;
  onChange: (next: {
    lat: number | null;
    lng: number | null;
    locationUrl: string | null;
    marketName?: string;
  }) => void;
  compact?: boolean;
}

/**
 * Zero-API-key store location & Yandex Maps link generator for shopkeepers.
 * Supports GPS auto-detect, Uzbekistan bazaar presets, link/coordinate paste,
 * 1-click Copy, direct Yandex Maps redirect, and optional manual OSM pin tweaking.
 */
export function StoreLocationLinkBuilder({
  value,
  storeTitle,
  onChange,
  compact = false,
}: StoreLocationLinkBuilderProps) {
  const [rawInput, setRawInput] = useState(value.locationUrl || '');
  const [copied, setCopied] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [showManualMap, setShowManualMap] = useState(false);

  const hasCoords =
    typeof value.lat === 'number' &&
    typeof value.lng === 'number' &&
    isValidLatLng(value.lat, value.lng);

  const generatedYandexUrl = useMemo(() => {
    return resolveStoreYandexUrl({
      locationUrl: value.locationUrl,
      latitude: value.lat ?? null,
      longitude: value.lng ?? null,
      title: storeTitle,
    });
  }, [value.locationUrl, value.lat, value.lng, storeTitle]);

  const nearestMarketInfo = useMemo(() => {
    if (!hasCoords) return null;
    return findNearestMarket(value.lat!, value.lng!);
  }, [hasCoords, value.lat, value.lng]);

  const applyCoordinates = (lat: number, lng: number, explicitUrl?: string, marketName?: string) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    const finalYandexUrl =
      explicitUrl || buildYandexLocationUrl({ lat: cleanLat, lng: cleanLng, title: storeTitle });
    setRawInput(finalYandexUrl);
    onChange({
      lat: cleanLat,
      lng: cleanLng,
      locationUrl: finalYandexUrl,
      marketName,
    });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      toast.error('Brauzer geolokatsiyani qo‘llab-quvvatlamaydi');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const nearest = findNearestMarket(lat, lng);
        applyCoordinates(lat, lng, undefined, nearest?.market.name);
        setGpsLoading(false);
        toast.success('Joylashuvingiz bo‘yicha Yandex Maps havolasi yaratildi!');
      },
      () => {
        setGpsLoading(false);
        toast.error('Geolokatsiyaga ruxsat berilmadi. Link tashlang yoki bozorni tanlang.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSelectMarket = (marketId: string) => {
    const market = UZBEKISTAN_AUTO_MARKETS.find((m) => m.id === marketId);
    if (!market) return;
    applyCoordinates(market.lat, market.lng, undefined, market.name);
    toast.success(`${market.name} uchun Yandex link yaratildi`);
  };

  const handleParseInput = () => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      onChange({ lat: null, lng: null, locationUrl: null });
      return;
    }

    const parsed = parseCoordinatesFromInput(trimmed, null);
    if (parsed && ['direct', 'yandex_url', 'google_url'].includes(parsed.source)) {
      const isDirectYandex = /^https:\/\/(?:[\w-]+\.)?yandex\.(uz|com|ru|by|kz)\//i.test(trimmed);
      const yandexUrl = isDirectYandex
        ? trimmed
        : buildYandexLocationUrl({ lat: parsed.lat, lng: parsed.lng, title: storeTitle });
      const nearest = findNearestMarket(parsed.lat, parsed.lng);
      applyCoordinates(parsed.lat, parsed.lng, yandexUrl, nearest?.market.name);
      toast.success('Koordinata aniqlandi va Yandex Maps havolasi yaratildi!');
      return;
    }

    // Preserve short share links such as https://yandex.uz/maps/-/... cleanly
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'https:' && /(?:yandex|google|2gis)\./i.test(url.hostname)) {
        onChange({
          lat: value.lat ?? null,
          lng: value.lng ?? null,
          locationUrl: url.toString(),
        });
        toast.success('Xarita havolasi saqlandi! Yandex Maps’da ochib tekshirishingiz mumkin.');
        return;
      }
    } catch {
      /* Handled below if invalid. */
    }

    toast.error(
      'Link yoki koordinata tanilmadi. Namuna: "41.2235, 69.2154" yoki Yandex Maps linkini tashlang.'
    );
  };

  const handleCopyYandexUrl = async () => {
    if (!generatedYandexUrl) return;
    try {
      await navigator.clipboard?.writeText(generatedYandexUrl);
      setCopied(true);
      toast.success('Yandex Maps havolasi nusxalandi!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Nusxalab bo‘lmadi, havolani qo‘lda belgilab ko‘chiring.');
    }
  };

  return (
    <div className="space-y-3 rounded-md border border-[#E2E5EA] bg-[#FAFAFC] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#182230]">
            <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Do‘kon lokatsiyasi va Yandex Maps havolasi (Bepul)</span>
          </h3>
          <p className="mt-0.5 text-[11px] text-[#667085]">
            Pullik map API kerak emas — lokatsiyadan Yandex Maps linki yarating, nusxalang yoki 1 bosishda xaritaga o‘ting.
          </p>
        </div>
      </div>

      {/* Quick Actions: GPS + Uzbekistan Auto Market Preset */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleUseGps}
          disabled={gpsLoading}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded border border-[var(--accent)] bg-[var(--accent-soft)] px-3 text-xs font-bold text-[var(--accent-hover)] hover:bg-primary-soft disabled:opacity-60"
        >
          <Crosshair
            className={`h-4 w-4 shrink-0 ${gpsLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{gpsLoading ? 'Aniqlanmoqda…' : 'Hozirgi joyimdan link yaratish (GPS)'}</span>
        </button>

        <div>
          <label htmlFor="market-preset-select" className="sr-only">
            Tayyor avtobozordan tanlash
          </label>
          <select
            id="market-preset-select"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleSelectMarket(e.target.value);
            }}
            className="min-h-11 w-full rounded border border-[#D1D1D6] bg-white px-3 text-xs font-semibold text-[#182230] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Tayyor avtobozor / hududdan tanlash…</option>
            {UZBEKISTAN_AUTO_MARKETS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.region})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Paste Link or Coordinates */}
      <div>
        <label
          htmlFor="location-url-or-coords"
          className="mb-1 block text-[11px] font-semibold text-[#182230]"
        >
          Yandex / Google Maps linki yoki koordinata (masalan: 41.2235, 69.2154)
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]"
              aria-hidden="true"
            />
            <input
              id="location-url-or-coords"
              type="text"
              spellCheck={false}
              autoComplete="off"
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleParseInput();
                }
              }}
              placeholder="https://yandex.uz/maps/... yoki 41.2235, 69.2154…"
              className="min-h-11 w-full rounded border border-[#D1D1D6] bg-white pl-9 pr-3 font-mono text-xs text-[#182230] placeholder:font-sans placeholder-[#667085] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleParseInput}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded border border-[#D1D1D6] bg-white px-4 text-xs font-bold text-[#182230] hover:bg-slate-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>Link yaratish</span>
          </button>
        </div>
      </div>

      {/* Generated Yandex Link Result + Copy + Direct Open */}
      {generatedYandexUrl && (
        <div className="space-y-2.5 rounded-md border border-[#E2E5EA] bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-emerald-700">
              Tayyor Yandex Maps havolasi
            </span>
            {hasCoords && (
              <span className="font-mono tabular-nums text-[#667085]">
                {value.lat!.toFixed(5)}, {value.lng!.toFixed(5)}
                {nearestMarketInfo ? ` • ${nearestMarketInfo.market.name}` : ''}
              </span>
            )}
          </div>

          <div className="field-group flex items-center gap-2 rounded border border-[#E2E5EA] bg-[#F5F6F8] px-2.5 py-2">
            <input
              type="text"
              readOnly
              aria-label="Yaratilgan Yandex Maps havolasi"
              value={generatedYandexUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent font-mono text-[11px] text-[#182230] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyYandexUrl()}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded border border-[#D1D1D6] bg-white px-3 text-xs font-bold text-[#182230] hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Nusxalandi!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#667085]" aria-hidden="true" />
                  <span>Havolani nusxalash</span>
                </>
              )}
            </button>

            <a
              href={generatedYandexUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Yandex Maps’da ochish</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-85" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      {/* Optional Free OpenStreetMap Manual Pin Picker */}
      {!compact && (
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setShowManualMap((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] hover:underline"
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showManualMap
                ? 'Qo‘shimcha xaritani yopish'
                : 'Qo‘shimcha: Xaritadan nuqtani qo‘lda belgilash (bepul OSM)'}
            </span>
          </button>

          {showManualMap && (
            <div className="mt-2">
              <LocationPickerMap
                value={hasCoords ? { lat: value.lat!, lng: value.lng! } : null}
                onChange={(c) => applyCoordinates(c.lat, c.lng, undefined, c.marketName)}
                height={230}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
