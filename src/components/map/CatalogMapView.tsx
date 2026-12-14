'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  Store,
  ExternalLink,
  ShieldCheck,
  Package,
  ChevronRight,
  Phone,
  Navigation2,
  Compass,
  Star,
  Layers,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ListingItem } from '@/components/listings/ListingCard';
import type { Currency } from '@/context/CurrencyContext';
import { PartListButton } from '@/components/listings/PartListButton';
import { BuyerPartImagePlaceholder } from '@/components/buyer/BuyerPartImagePlaceholder';
import { PartsMap, type MapMarkerItem } from '@/components/map/PartsMap';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';
import { PriceDisplay } from '@/components/ui/PriceDisplay';
import { coordinateSourceLabel, type CoordinateSource } from '@/lib/coordinate-source';
import { requiresUnoptimizedImage } from '@/lib/image-variants';

export interface StoreMapItem {
  sellerId: string;
  storeName: string;
  sellerName?: string;
  phone?: string | null;
  region: string;
  marketName?: string | null;
  marketRow?: string | null;
  shopNumber?: string | null;
  marketAddress?: string | null;
  addressNote?: string | null;
  latitude: number;
  longitude: number;
  distanceKm?: number | null;
  isVerified?: boolean;
  rating?: number;
  reviewsCount?: number;
  listingsCount: number;
  listings: {
    id: string;
    title: string;
    priceUzs: number;
    priceUsd: number;
    images?: string[];
  }[];
  yandexUrl?: string;
  yandexRouteUrl?: string;
  googleUrl?: string;
  coordinateSource?: CoordinateSource;
}

export interface CatalogMapViewProps {
  listings: ListingItem[];
  userCoords?: { lat: number; lng: number } | null;
  selectedRegion?: string;
  query?: string;
  category?: string;
  modelId?: string;
  year?: number;
  condition?: string;
  origin?: string;
  fitOnly?: boolean;
  minPrice?: string;
  maxPrice?: string;
  currency?: Currency;
  delivery?: boolean;
  onSelectListing?: (listing: ListingItem) => void;
}

export function CatalogMapView({
  listings,
  userCoords,
  selectedRegion,
  query,
  category,
  modelId,
  year,
  condition,
  origin,
  fitOnly,
  minPrice,
  maxPrice,
  currency = 'UZS',
  delivery,
}: CatalogMapViewProps) {
  const [activeTab, setActiveTab] = useState<'stores' | 'listings'>('stores');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [mapStores, setMapStores] = useState<StoreMapItem[] | null>(null);
  const [selectedStoreInventory, setSelectedStoreInventory] = useState<StoreMapItem['listings'] | null>(null);
  const [copiedStoreId, setCopiedStoreId] = useState<string | null>(null);

  const handleCopyStoreYandexUrl = async (store: StoreMapItem) => {
    const link = store.yandexUrl || store.yandexRouteUrl;
    if (!link) return;
    try {
      await navigator.clipboard?.writeText(link);
      setCopiedStoreId(store.sellerId);
      toast.success('Yandex Maps havolasi nusxalandi!');
      setTimeout(() => setCopiedStoreId(null), 2000);
    } catch {
      toast.error('Havolani nusxalab bo‘lmadi');
    }
  };

  // Load store pins and inventory from the same database-backed map API used by store details.
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '100' });
    if (query?.trim()) params.set('q', query.trim());
    if (selectedRegion) params.set('region', selectedRegion);
    if (category && category !== 'all') params.set('category', category);
    if (modelId) params.set('modelId', modelId);
    if (year) params.set('year', String(year));
    if (condition) params.set('condition', condition);
    if (origin) params.set('origin', origin);
    if (fitOnly) params.set('fitOnly', 'true');
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (currency) params.set('currency', currency);
    if (delivery) params.set('delivery', 'true');
    if (userCoords) { params.set('lat', String(userCoords.lat)); params.set('lng', String(userCoords.lng)); }
    fetch(`/api/map?${params}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Map data unavailable');
        const data = await response.json();
        if (!controller.signal.aborted) setMapStores(Array.isArray(data.stores) ? data.stores : []);
      })
      .catch(() => { if (!controller.signal.aborted) setMapStores(null); });
    return () => controller.abort();
  }, [query, selectedRegion, category, userCoords, modelId, year, condition, origin, fitOnly, minPrice, maxPrice, currency, delivery]);

  // Build a local fallback while the authoritative map query loads or is unavailable.
  const localStores: StoreMapItem[] = useMemo(() => {
    const map = new Map<string, StoreMapItem>();

    for (const item of listings) {
      const sellerId = item.sellerId || item.id;
      let lat = item.latitude ?? null;
      let lng = item.longitude ?? null;

      if (lat === null || lng === null) {
        const fallback = getFallbackCoordinates(
          item.marketName || item.marketAddress || item.region
        );
        lat = fallback.lat;
        lng = fallback.lng;
      }

      if (!map.has(sellerId)) {
        const storeName = item.storeName || item.sellerName || 'Do‘kon';
        const yandexUrl = `https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map&text=${encodeURIComponent(
          storeName
        )}`;
        const yandexRouteUrl = `https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`;
        const googleUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

        map.set(sellerId, {
          sellerId,
          storeName,
          sellerName: item.sellerName || undefined,
          phone: item.phone || null,
          region: item.region || 'O‘zbekiston',
          marketName: item.marketName || 'Avtobozor',
          marketRow: item.marketRow,
          shopNumber: item.shopNumber,
          marketAddress: item.marketAddress || item.region,
          addressNote: item.addressNote || null,
          latitude: lat,
          longitude: lng,
          coordinateSource: item.coordinateSource || 'market_estimate',
          distanceKm: item.distanceKm,
          isVerified: item.isVerified,
          reviewsCount: 0,
          listingsCount: 0,
          listings: [],
          yandexUrl,
          yandexRouteUrl,
          googleUrl,
        });
      }

      const store = map.get(sellerId)!;
      store.listingsCount += 1;
      store.listings.push({
        id: item.id,
        title: item.title,
        priceUzs: item.priceUzs,
        priceUsd: item.priceUsd,
        images: item.images,
      });
    }

    const list = Array.from(map.values());
    if (userCoords) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [listings, userCoords]);
  const stores = mapStores ?? localStores;

  useEffect(() => {
    if (!selectedStoreId) { setSelectedStoreInventory(null); return; }
    const controller = new AbortController();
    fetch(`/api/map/stores/${encodeURIComponent(selectedStoreId)}`, { signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error('Store details unavailable'); return response.json(); })
      .then(data => { if (!controller.signal.aborted) setSelectedStoreInventory(Array.isArray(data.listings) ? data.listings : null); })
      .catch(() => { if (!controller.signal.aborted) setSelectedStoreInventory(null); });
    return () => controller.abort();
  }, [selectedStoreId]);

  // Set default selected store or listing
  useEffect(() => {
    if (stores.length > 0 && (!selectedStoreId || !stores.some(store => store.sellerId === selectedStoreId))) {
      setSelectedStoreId(stores[0].sellerId);
    }
    if (listings.length > 0 && !selectedListingId) {
      setSelectedListingId(listings[0].id);
    }
  }, [stores, listings, selectedStoreId, selectedListingId]);

  // Map markers: one clean price/store badge per location
  const markers: MapMarkerItem[] = useMemo(() => {
    if (activeTab === 'stores') {
      return stores.map((s) => ({
        id: s.sellerId,
        lat: s.latitude,
        lng: s.longitude,
        title: s.storeName,
        priceText: `${s.listingsCount} ta qism`,
        storeName: s.storeName,
        addressNote: `${s.marketName || ''} ${s.marketRow ? `· ${s.marketRow}` : ''} ${
          s.shopNumber ? `· ${s.shopNumber}` : ''
        }`.trim(),
        coordinateSource: s.coordinateSource,
        raw: s,
      }));
    }

    return listings.map((item) => {
      let lat = item.latitude ?? null;
      let lng = item.longitude ?? null;
      if (lat === null || lng === null) {
        const fallback = getFallbackCoordinates(
          item.marketName || item.marketAddress || item.region
        );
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
        coordinateSource: item.coordinateSource || 'market_estimate',
        raw: item,
      };
    });
  }, [activeTab, stores, listings]);

  // Calculate focal coordinates
  const activeStore = useMemo(() => {
    const store = stores.find((s) => s.sellerId === selectedStoreId) || stores[0] || null;
    return store && selectedStoreInventory ? { ...store, listings: selectedStoreInventory, listingsCount: selectedStoreInventory.length } : store;
  }, [stores, selectedStoreId, selectedStoreInventory]);

  const activeListing = useMemo(() => {
    return listings.find((l) => l.id === selectedListingId) || listings[0] || null;
  }, [listings, selectedListingId]);

  const centerCoords: [number, number] = useMemo(() => {
    if (activeTab === 'stores' && activeStore) {
      return [activeStore.latitude, activeStore.longitude];
    }
    if (activeTab === 'listings' && activeListing) {
      const lat = activeListing.latitude ?? getFallbackCoordinates(activeListing.region).lat;
      const lng = activeListing.longitude ?? getFallbackCoordinates(activeListing.region).lng;
      return [lat, lng];
    }
    if (userCoords) {
      return [userCoords.lat, userCoords.lng];
    }
    if (selectedRegion) {
      const fb = getFallbackCoordinates(selectedRegion);
      return [fb.lat, fb.lng];
    }
    return [41.2235, 69.2154]; // Default: Sergeli
  }, [activeTab, activeStore, activeListing, userCoords, selectedRegion]);

  return (
    <div className="overflow-hidden rounded border border-[#E2E5EA] bg-white">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5EA] bg-[#F5F6F8] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-[var(--accent)] text-white">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h3 className="flex items-center gap-2 text-xs font-bold text-[#182230]">
              <span>Xarita va do‘konlar</span>
              <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                {selectedRegion || 'O‘zbekiston'} · {stores.length} ta do‘kon
              </span>
            </h3>
            <p className="text-[11px] text-[#667085]">Do‘konlar va ehtiyot qismlar joylashuvi</p>
          </div>
        </div>

        {/* Tab Switcher: Do'konlar | Ehtiyot qismlar */}
        <div className="flex items-center rounded border border-[#E2E5EA] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('stores')}
            className={`flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold ${
              activeTab === 'stores'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[#667085] hover:text-[#182230]'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Do‘konlar ({stores.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('listings')}
            className={`flex items-center gap-1.5 rounded px-3 py-1 text-xs font-semibold ${
              activeTab === 'listings'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[#667085] hover:text-[#182230]'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Ehtiyot qismlar ({listings.length})</span>
          </button>
        </div>
      </div>

      {/* Main Split-View Layout */}
      <div className="grid min-h-[620px] grid-cols-1 lg:grid-cols-12">
        {/* Left Panel: Scrollable Stores or Listings List */}
        <div className="order-2 flex flex-col border-t border-[#E2E5EA] bg-white lg:order-1 lg:col-span-5 lg:max-h-[620px] lg:border-r lg:border-t-0 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-[#E2E5EA] bg-[#F5F6F8] p-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#667085]">
              {activeTab === 'stores'
                ? `Yaqindagi do‘konlar (${stores.length})`
                : `Topilgan detallar (${listings.length})`}
            </span>
            <span className="text-[10px] text-[#667085]">Tanlash uchun bosing</span>
          </div>

          <div className="space-y-2.5 divide-y divide-[#F0F2F5] p-2.5 lg:flex-1 lg:overflow-y-auto">
            {activeTab === 'stores' ? (
              stores.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#667085]">
                  Ushbu hududda hali ro‘yxatdan o‘tgan do‘konlar topilmadi.
                </div>
              ) : (
                stores.map((store) => {
                  const isSelected = store.sellerId === selectedStoreId;
                  return (
                    <div
                      key={store.sellerId}
                      className={`rounded-md border p-3 ${
                        isSelected
                          ? 'border-[#0A1F44] bg-[var(--accent-soft)]'
                          : 'border-transparent bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#182230]">
                            <Store className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                            <span className="truncate">{store.storeName}</span>
                            {store.isVerified && (
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                            )}
                          </h4>
                          <p className="mt-1 flex items-center gap-1 text-[11px] leading-tight text-slate-600">
                            <MapPin size={12} aria-hidden="true" />
                            {store.marketName || 'Avtobozor'}
                            {store.marketRow && ` · ${store.marketRow}`}
                            {store.shopNumber && ` · ${store.shopNumber}`}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#667085]">{coordinateSourceLabel(store.coordinateSource)}</p>
                          {store.addressNote && (
                            <p className="mt-0.5 text-[10px] italic text-[#667085]">
                              Mo‘ljal: {store.addressNote}
                            </p>
                          )}
                        </div>

                        {store.distanceKm !== null && store.distanceKm !== undefined && (
                          <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[var(--accent)]">
                            ~{store.distanceKm} km
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={`Xaritada ko‘rish: ${store.storeName}`}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedStoreId(store.sellerId)}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[var(--line)] bg-white text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        >
                          <MapPin size={16} aria-hidden="true" />
                        </button>
                      </div>

                      {/* Store Meta & Action Links */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                        <span className="font-semibold text-slate-600">
                          <Package className="inline h-3.5 w-3.5" aria-hidden="true" />{' '}
                          {store.listingsCount} ta ehtiyot qism mavjud
                        </span>

                        <div className="flex items-center gap-1.5">
                          {store.phone && (
                            <a
                              href={`tel:${store.phone}`}
                              className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                            >
                              <Phone className="h-2.5 w-2.5 text-emerald-600" />
                              <span>Qo‘ng‘iroq</span>
                            </a>
                          )}
                          <a
                            href={store.yandexRouteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded bg-[#EAF6FF] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-hover)] hover:bg-[#F0F2F5]"
                          >
                            <Navigation2 className="h-2.5 w-2.5" />
                            <span>Yandex Navigator’da ochish</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              listings.map((item) => {
                const isSelected = item.id === selectedListingId;
                return (
                  <div
                    key={item.id}
                    className={`rounded-md border p-2.5 ${
                      isSelected
                        ? 'border-[#0A1F44] bg-[var(--accent-soft)]'
                        : 'border-transparent bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-[#E2E5EA] bg-[#F5F6F8]">
                        {item.images?.[0] ? (
                          <Image
                            src={item.images[0]}
                            alt={item.title}
                            fill
                            unoptimized={requiresUnoptimizedImage(item.images[0])}
                            className="object-cover"
                            sizes="64px"
                          />
                        ) : (
                          <BuyerPartImagePlaceholder />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="truncate text-xs font-bold text-[#182230]">
                            {item.title}
                          </h4>
                          <button
                            type="button"
                            aria-label={`Xaritada ko‘rish: ${item.title}`}
                            aria-pressed={isSelected}
                            onClick={() => setSelectedListingId(item.id)}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-[var(--line)] bg-white text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                          >
                            <MapPin size={16} aria-hidden="true" />
                          </button>
                          <span className="shrink-0 rounded bg-[#F0F2F5] px-1.5 py-0.5 text-[9px] font-medium text-[#667085]">
                            {{ NEW: 'Yangi', USED: 'Ishlatilgan', ORIGINAL: 'Original', ANALOG: 'Analog' }[item.condition]}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#667085]">
                          <Store className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                          <span className="truncate">{item.storeName || item.sellerName || 'Do‘kon'}</span>
                          {item.isVerified && (
                            <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                          )}
                        </div>

                        <div className="mt-1 flex items-baseline justify-between">
                          <div className="text-sm font-semibold text-[#182230]">
                            <PriceDisplay
                              priceUzs={item.priceUzs}
                              priceUsd={item.priceUsd}
                              monospace={false}
                            />
                          </div>
                          <PartListButton compact part={{ id: item.id, title: item.title, category: item.category, oemNumber: item.oemNumber, condition: item.condition, priceUzs: item.priceUzs, priceUsd: item.priceUsd, images: item.images || [], carModels: item.carModels }} />
                          <Link
                            href={`/listings/${item.id}`}
                            className="inline-flex items-center text-[10px] font-semibold text-[var(--accent)] hover:underline"
                          >
                            Batafsil <ChevronRight className="ml-0.5 h-2.5 w-2.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Interactive CartoDB Positron Light Map */}
        <div className="relative order-1 min-h-[400px] bg-[#F5F6F8] lg:order-2 lg:col-span-7 lg:min-h-[620px] xl:col-span-8">
          <PartsMap
            markers={markers}
            center={centerCoords}
            zoom={activeTab === 'stores' && activeStore ? 16 : 14}
            selectedId={activeTab === 'stores' ? selectedStoreId : selectedListingId}
            onSelectMarker={(marker) => {
              if (activeTab === 'stores') {
                setSelectedStoreId(marker.id);
              } else {
                setSelectedListingId(marker.id);
              }
            }}
            height="100%"
          />

          {/* Active Store / Item Floating Inspector Card */}
          {activeStore && (
            <div className="absolute bottom-4 left-4 right-4 z-[1000] rounded border border-[#E2E5EA] bg-white p-3.5 sm:right-auto sm:max-w-md">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Store className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span className="truncate text-xs font-bold text-[#182230]">
                      {activeStore.storeName}
                    </span>
                    {activeStore.isVerified && (
                      <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-bold text-[var(--accent-hover)]">
                        Tasdiqlangan
                      </span>
                    )}
                  </div>

                  <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600">
                    <MapPin size={13} aria-hidden="true" />
                    <span className="font-semibold">{activeStore.marketName || 'Avtobozor'}</span>
                    {activeStore.marketRow && `, ${activeStore.marketRow}`}
                    {activeStore.shopNumber && `, ${activeStore.shopNumber}`}
                  </p>
                  {activeStore.addressNote && (
                    <p className="mt-0.5 text-[10px] italic text-[#667085]">
                      Mo‘ljal: {activeStore.addressNote}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {/* Yandex Maps direct deeplink */}
                    <a
                      href={activeStore.yandexUrl || activeStore.yandexRouteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
                    >
                      <Navigation2 className="h-3.5 w-3.5" />
                      <span>Yandex Maps’da ochish</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopyStoreYandexUrl(activeStore)}
                      className="inline-flex items-center gap-1 rounded border border-[#CBD1DA] bg-white px-2.5 py-1 text-xs font-semibold text-[#182230] hover:bg-[#F5F6F8]"
                    >
                      {copiedStoreId === activeStore.sellerId ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Nusxalandi</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#667085]" />
                          <span>Linkni nusxalash</span>
                        </>
                      )}
                    </button>

                    {activeStore.yandexRouteUrl && (
                      <a
                        href={activeStore.yandexRouteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-[#CBD1DA] bg-white px-2.5 py-1 text-xs font-semibold text-[#182230] hover:bg-[#F5F6F8]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#FF3B30]" />
                        <span>Navigator</span>
                      </a>
                    )}

                    {activeStore.phone && (
                      <a
                        href={`tel:${activeStore.phone}`}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Phone className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{activeStore.phone}</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span className="inline-block rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[var(--accent-hover)]">
                    {activeStore.listingsCount} ta detal
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
