'use client';

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ChevronDown,
  Cuboid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
  MapPin,
  LocateFixed,
  Map as MapIcon,
  LayoutGrid,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { CatalogSearch } from '@/components/search/CatalogSearch';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { ListingCard, type ListingItem } from '@/components/listings/ListingCard';
import { CatalogMapView } from '@/components/map/CatalogMapView';
import { HomeHero3D } from '@/components/home/HomeHero3D';
import { PartRequestForm } from '@/components/requests/PartRequestForm';
import { CATALOG_CATEGORIES, LISTING_CONDITIONS, REGIONS, type CatalogCategory } from '@/lib/catalog';
import { PART_ZONES, parsePartZone, type PartZoneId } from '@/lib/part-zones';
import { findNearestMarket } from '@/lib/geo-map';

const POPULAR_REGIONS = [
  { label: 'Barcha hududlar', value: '' },
  { label: 'Andijon', value: 'Andijon' },
  { label: 'Toshkent sh.', value: 'Toshkent shahar' },
  { label: 'Samarqand', value: 'Samarqand' },
  { label: 'Farg‘ona', value: 'Farg‘ona' },
  { label: 'Namangan', value: 'Namangan' },
  { label: 'Buxoro', value: 'Buxoro' },
  { label: 'Qashqadaryo', value: 'Qashqadaryo' },
];

function CatalogZoneSync({ onZoneChange }: { onZoneChange: (zone: PartZoneId) => void }) {
  const params = useSearchParams();
  const zone = parsePartZone(params.get('zone'));
  useEffect(() => { onZoneChange(zone); }, [zone, onZoneChange]);
  return null;
}

export default function BuyerHomePage() {
  const { query, setQuery, selectedCar, selectCar } = useCatalog();
  const { currency } = useCurrency();
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<CatalogCategory>('all');
  const [condition, setCondition] = useState<keyof typeof LISTING_CONDITIONS | ''>('');
  const [region, setRegion] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [delivery, setDelivery] = useState(false);
  const [sort, setSort] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState({ key: '', page: 0 });

  const handleGetLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      alert('Qurilmangiz geolokatsiyani qo‘llab-quvvatlamaydi');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setSort('nearest');
        const nearest = findNearestMarket(coords.lat, coords.lng);
        if (nearest) {
          setLocationLabel(`${nearest.market.name} (~${nearest.distanceKm} km)`);
        } else {
          setLocationLabel('Mening lokatsiyam');
        }
        setLocating(false);
      },
      (err) => {
        console.warn('Geolokatsiya olinmadi:', err);
        setLocating(false);
        alert('Geolokatsiyani aniqlab bo‘lmadi. Iltimos, brauzerda joylashuv ruxsatini bering.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  useEffect(() => {
    const revealVehicle = () => {
      if (window.location.hash === '#vehicle-selector') setShowFilters(true);
    };
    revealVehicle();
    window.addEventListener('hashchange', revealVehicle);
    return () => window.removeEventListener('hashchange', revealVehicle);
  }, []);
  useEffect(() => {
    if (showFilters && window.location.hash === '#vehicle-selector') {
      document.getElementById('vehicle-selector')?.focus();
    }
  }, [showFilters]);
  useEffect(() => { const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300); return () => clearTimeout(timer); }, [query]);
  const searchKey = useMemo(() => {
    const params = new URLSearchParams({ currency, sort, limit: '24' });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    if (category !== 'all') params.set('zone', category);
    if (condition) params.set('condition', condition);
    if (region) params.set('region', region);
    if (userCoords) {
      params.set('lat', String(userCoords.lat));
      params.set('lng', String(userCoords.lng));
    }
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (delivery) params.set('delivery', 'true');
    return params.toString();
  }, [debouncedQuery, selectedCar?.modelId, selectedCar?.year, currency, sort, category, condition, region, userCoords, minPrice, maxPrice, delivery]);
  const page = pagination.key === searchKey ? pagination.page : 0;
  useEffect(() => {
    setLoading(true); setError('');
    if (pagination.key !== searchKey) {
      setPagination({ key: searchKey, page: 0 });
      return;
    }
    const controller = new AbortController();
    fetch(`/api/search?${searchKey}&offset=${page * 24}`, { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'E’lonlarni yuklab bo‘lmadi.');
      if (controller.signal.aborted) return;
      setListings(previous => page === 0 ? data.hits : [...previous, ...data.hits.filter((item: ListingItem) => !previous.some(old => old.id === item.id))]);
      setTotal(data.total);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      const message = failure instanceof Error ? failure.message : '';
      setError(message === 'Failed to fetch' || failure instanceof TypeError
        ? 'Qidiruv xizmatiga ulanib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.'
        : message || 'Qidiruv ishlamadi.');
    })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [searchKey, page, retry, pagination.key]);
  const categoryLabel = PART_ZONES.find(item => item.id === category)?.label;
  const selectCategory = (zone: PartZoneId) => {
    setCategory(zone);
    const url = new URL(window.location.href);
    if (zone === 'all') url.searchParams.delete('zone');
    else url.searchParams.set('zone', zone);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const chips: { id: string; label: ReactNode; remove: () => void; description: string }[] = [];
  if (query.trim()) chips.push({ id: 'query', label: <span className="font-mono tabular-nums">{query.trim()}</span>, description: 'Qidiruvni olib tashlash', remove: () => setQuery('') });
  if (selectedCar) chips.push({
    id: 'car', description: 'Avtomobil filtrini olib tashlash', remove: () => selectCar(null),
    label: <>{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year && <span className="ml-1 font-mono tabular-nums">{selectedCar.year}</span>}{selectedCar.vin && <span className="ml-1 font-mono tabular-nums">· {selectedCar.vin}</span>}</>,
  });
  if (category !== 'all') chips.push({ id: 'category', label: categoryLabel, description: 'Toifa filtrini olib tashlash', remove: () => selectCategory('all') });
  if (condition) chips.push({ id: 'condition', label: LISTING_CONDITIONS[condition].label, description: 'Holat filtrini olib tashlash', remove: () => setCondition('') });
  if (region) chips.push({ id: 'region', label: region, description: 'Hudud filtrini olib tashlash', remove: () => setRegion('') });
  if (userCoords) {
    chips.push({
      id: 'gps',
      label: <span className="flex items-center gap-1 font-bold text-[#007AFF]"><LocateFixed size={12} />{locationLabel || 'Yaqin do‘konlar'}</span>,
      description: 'Lokatsiyani tozalash',
      remove: () => { setUserCoords(null); setLocationLabel(null); if (sort === 'nearest') setSort('newest'); },
    });
  }
  if (minPrice || maxPrice) chips.push({
    id: 'price', description: 'Narx filtrini olib tashlash', remove: () => { setMinPrice(''); setMaxPrice(''); },
    label: <span className="font-mono tabular-nums">{minPrice && maxPrice ? `${minPrice} – ${maxPrice}` : minPrice ? `${minPrice} dan` : `${maxPrice} gacha`} {currency}</span>,
  });
  if (delivery) chips.push({ id: 'delivery', label: 'Yetkazib berish', description: 'Yetkazib berish filtrini olib tashlash', remove: () => setDelivery(false) });
  const clearFilters = () => {
    setQuery(''); selectCar(null); selectCategory('all'); setCondition(''); setRegion(''); setMinPrice(''); setMaxPrice(''); setDelivery(false); setUserCoords(null); setLocationLabel(null);
  };
  const closeFilters = () => { setShowFilters(false); filterButton.current?.focus(); };
  const listingGrid = 'grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3';

  return <>
    <Suspense fallback={null}><CatalogZoneSync onZoneChange={setCategory} /></Suspense>
    <div className={`mx-auto max-w-[1536px] px-4 py-6 pb-20 ${viewMode === 'grid' ? 'grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]' : 'flex flex-col gap-5'}`}>
    <button ref={filterButton} type="button" onClick={() => setShowFilters(value => !value)}
      aria-expanded={showFilters} aria-controls="catalog-filters"
      className={`flex h-11 items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold hover:border-[#D1D1D6] ${viewMode === 'grid' ? 'lg:hidden' : 'self-start'}`}>
      <SlidersHorizontal size={17} aria-hidden="true" />Filtrlar{chips.length > 0 && <span className="font-mono tabular-nums">({chips.length})</span>}
      <ChevronDown size={16} aria-hidden="true" className={showFilters ? 'rotate-180' : ''} />
    </button>

    <aside id="catalog-filters" aria-label="E’lon filtrlari"
      onKeyDown={event => { if (event.key === 'Escape' && (viewMode === 'map' || window.innerWidth < 1024)) { event.preventDefault(); closeFilters(); } }}
      className={`w-full shrink-0 rounded-md border border-slate-200 bg-white p-4 ${viewMode === 'grid' ? 'lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:w-[280px] lg:overflow-y-auto' : 'fixed inset-x-4 top-24 z-50 max-w-md shadow-2xl mx-auto max-h-[80vh] overflow-y-auto'} ${showFilters ? 'block' : viewMode === 'grid' ? 'hidden lg:block' : 'hidden'}`}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal size={16} aria-hidden="true" />Filtrlar</h2>
        <button type="button" onClick={closeFilters} aria-label="Filtrlarni yopish" className="rounded p-1 text-muted hover:bg-slate-100"><X size={18} /></button>
      </div>
      <section id="vehicle-selector" tabIndex={-1} aria-label="Avtomobil tanlash" className="scroll-mt-24">
        <CarSelector garage layout="sidebar" initialCar={selectedCar} onSelectCar={selectCar} />
      </section>

      <nav aria-label="Detal toifalari" className="mt-5 border-t border-slate-200 pt-4">
        <h2 className="mb-2 text-sm font-bold">Ehtiyot qism toifalari</h2>
        <ul className="space-y-1">
          {CATALOG_CATEGORIES.map(item => <li key={item.id}>
            <button type="button" aria-pressed={category === item.id} aria-controls="catalog-results" onClick={() => selectCategory(item.id)}
              className={`flex min-h-10 w-full items-center gap-2.5 rounded px-2 py-2 text-left text-xs font-semibold transition-colors ${category === item.id ? 'bg-blue-50 text-[#0062CC]' : 'text-muted hover:bg-slate-50 hover:text-foreground'}`}>
              <CategoryIcon category={item.id} className="h-6 w-6 shrink-0" /><span>{item.label}</span>
            </button>
          </li>)}
        </ul>
      </nav>

      <section aria-labelledby="additional-filters-title" className="mt-4 border-t border-slate-200 pt-4">
        <h2 id="additional-filters-title" className="mb-3 text-sm font-bold">Qo‘shimcha filtrlar</h2>
        <fieldset>
          <legend className="mb-1 text-xs font-semibold text-muted">Qism holati</legend>
          <label className="flex min-h-8 cursor-pointer items-center gap-2 text-xs text-muted"><input type="radio" name="condition" checked={!condition} onChange={() => setCondition('')} className="accent-primary" />Barchasi</label>
          {(Object.keys(LISTING_CONDITIONS) as (keyof typeof LISTING_CONDITIONS)[]).map(value => <label key={value} className="flex min-h-8 cursor-pointer items-center gap-2 text-xs text-muted">
            <input type="radio" name="condition" checked={condition === value} onChange={() => setCondition(value)} className="accent-primary" />{LISTING_CONDITIONS[value].label}
          </label>)}
        </fieldset>
        <label className="mt-4 block text-xs font-semibold text-muted">Hudud
          <select value={region} onChange={event => setRegion(event.target.value)} className="catalog-input mt-2 !text-xs"><option value="">Barcha hududlar</option>{REGIONS.map(value => <option key={value}>{value}</option>)}</select>
        </label>
        <fieldset className="mt-4">
          <legend className="text-xs font-semibold text-muted">Narx oralig‘i <span className="font-mono tabular-nums">({currency})</span></legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input aria-label="Minimal narx" type="number" min="0" step="any" value={minPrice} onChange={event => setMinPrice(event.target.value)} placeholder="Dan" className="catalog-input !px-2 font-mono !text-xs tabular-nums" />
            <input aria-label="Maksimal narx" type="number" min="0" step="any" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} placeholder="Gacha" className="catalog-input !px-2 font-mono !text-xs tabular-nums" />
          </div>
        </fieldset>
        <label className="mt-4 flex cursor-pointer items-start gap-2 text-xs leading-5 text-muted"><input type="checkbox" checked={delivery} onChange={event => setDelivery(event.target.checked)} className="mt-1 accent-primary" />Viloyatlarga yetkazib berish bor</label>
      </section>
      <button type="button" onClick={clearFilters} className="mt-5 flex h-10 w-full items-center justify-center gap-2 rounded border border-slate-200 text-xs font-semibold text-muted hover:border-[#D1D1D6] hover:bg-slate-50"><RotateCcw size={14} aria-hidden="true" />Filtrni tozalash</button>
      <button type="button" onClick={() => { setShowFilters(false); document.getElementById('catalog-results')?.focus(); }} className="mt-2 h-11 w-full rounded bg-primary text-sm font-bold text-white hover:bg-[#0062CC] lg:hidden">Natijalarni ko‘rish</button>
    </aside>

    <div className="min-w-0">
      <HomeHero3D />
      <section id="catalog-search" tabIndex={-1} aria-labelledby="catalog-search-title" className="scroll-mt-24 rounded-md border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h1 id="catalog-search-title" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight"><Search size={20} className="text-primary" aria-hidden="true" />Ehtiyot qismlar katalogi</h1>
          <Link href="/garage" prefetch={false} className="inline-flex h-9 items-center gap-2 rounded border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800 hover:border-blue-300 hover:bg-blue-100"><Cuboid size={16} aria-hidden="true" />3D garaj</Link>
        </div>
        <div className="md:hidden"><CatalogSearch /></div>

        {/* Quick Region & Proximity Location Bar */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-thin">
            <span className="text-[11px] font-bold text-muted uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
              <MapPin size={13} className="text-[#007AFF]" />Hudud:
            </span>
            {POPULAR_REGIONS.map((reg) => {
              const active = region === reg.value;
              return (
                <button
                  key={reg.label}
                  type="button"
                  onClick={() => {
                    setRegion(reg.value);
                  }}
                  className={`shrink-0 rounded px-2.5 py-1 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#007AFF] text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-muted hover:border-[#D1D1D6] hover:bg-slate-100'
                  }`}
                >
                  {reg.label}
                </button>
              );
            })}
          </div>

          {/* GPS Locate Button */}
          <button
            type="button"
            onClick={handleGetLocation}
            disabled={locating}
            title="Mening turgan joyimga eng yaqin do‘konlar va zapchastlarni ko‘rsatish"
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 text-xs font-bold transition-all ${
              userCoords
                ? 'border-[#007AFF] bg-blue-50 text-[#007AFF]'
                : 'border-slate-200 bg-white text-muted hover:border-[#D1D1D6] hover:bg-slate-50'
            }`}
          >
            <LocateFixed size={13} className={locating ? 'animate-spin text-[#007AFF]' : 'text-[#007AFF]'} />
            <span>{locating ? 'Aniqlanmoqda…' : userCoords ? 'Yaqindagi do‘konlar faol' : 'Mening yaqinimda (GPS)'}</span>
          </button>
        </div>

        {chips.length > 0 && <div aria-label="Tanlangan filtrlar" className="mt-4 flex flex-wrap gap-2">
          {chips.map(chip => <button key={chip.id} type="button" onClick={chip.remove}
            className="inline-flex max-w-full items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-left text-xs text-muted hover:border-[#D1D1D6] hover:bg-slate-100">
            <span className="sr-only">{chip.description}: </span><span className="min-w-0 break-words">{chip.label}</span><X size={13} aria-hidden="true" className="shrink-0" />
          </button>)}
        </div>}
      </section>

      <section id="catalog-results" tabIndex={-1} aria-label="E’lonlar" className="mt-5 min-w-0 scroll-mt-20">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="break-words text-base font-bold">{category === 'all' ? 'Barcha ehtiyot qismlar' : categoryLabel}</h2>
            <span role="status" className="font-mono text-xs tabular-nums text-muted">{loading ? 'Qidirilmoqda…' : error ? '' : `${total.toLocaleString('uz-UZ')} ta e’lon topildi`}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* macOS Segmented Control: Ro'yxat | Xarita */}
            <div className="flex items-center rounded-full border border-[#D1D1D6] bg-[#E5E5EA]/60 p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#1D1D1F] shadow-xs'
                    : 'text-[#8E8E93] hover:text-[#1D1D1F]'
                }`}
                title="Ro‘yxat ko‘rinishi"
              >
                <LayoutGrid size={13} />
                <span>Ro‘yxat</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  viewMode === 'map'
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'text-[#8E8E93] hover:text-[#1D1D1F]'
                }`}
                title="Xarita Split-View ko‘rinishi"
              >
                <MapIcon size={13} />
                <span>Xarita</span>
              </button>
            </div>

            <select aria-label="Saralash" value={sort} onChange={event => setSort(event.target.value)} className="h-9 max-w-full rounded border border-slate-200 bg-white px-2 text-xs text-muted">
              <option value="newest">Eng yangi</option>
              <option value="nearest">Yaqin masofadagi</option>
              <option value="price_asc">Avval arzonlari</option>
              <option value="price_desc">Avval qimmatlari</option>
            </select>
          </div>
        </div>
        {error ? <div role="alert" className="rounded-md border border-red-200 bg-white p-5"><AlertCircle size={20} className="mb-2 text-red-700" /><p className="text-sm text-muted">{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 text-sm font-semibold underline">Qayta urinish</button></div>
          : loading && page === 0 ? <div role="status" aria-label="E’lonlar yuklanmoqda" className={listingGrid}>{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[280px] animate-pulse rounded-md border border-slate-200 bg-white p-3"><div className="mb-3 flex gap-2"><div className="h-[76px] w-[76px] rounded bg-slate-100" /><div className="flex-1 space-y-2"><div className="h-3 bg-slate-100" /><div className="h-8 bg-slate-100" /></div></div><div className="h-5 w-2/3 bg-slate-100" /><div className="mt-3 h-12 bg-slate-50" /><div className="mt-4 h-9 bg-slate-100" /></div>)}</div>
          : viewMode === 'map' ? <CatalogMapView listings={listings} userCoords={userCoords} selectedRegion={region} query={query} category={category} />
          : listings.length ? <div className={listingGrid}>{listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} eager={index < 3} />)}</div>
          : <div className="rounded-md border border-slate-200 bg-white p-5"><h3 className="text-base font-semibold">Hozircha mos e’lon topilmadi</h3><p className="mt-1 text-sm text-muted">Filtrlarni o‘zgartiring yoki pastdagi forma orqali sotuvchilardan so‘rang.</p>{chips.length > 0 && <button type="button" onClick={clearFilters} className="mt-3 text-xs font-semibold underline">Filtrni tozalash</button>}</div>}
        {!error && listings.length > 0 && listings.length < total && page < 41 && <button type="button" disabled={loading} onClick={() => setPagination({ key: searchKey, page: page + 1 })} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded border border-slate-200 bg-white text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">{loading ? 'Yuklanmoqda…' : 'Yana e’lonlarni ko‘rish'}<ChevronDown size={16} /></button>}
      </section>

      <section className="mt-6 rounded-md border border-slate-800 bg-[#1D1D1F] p-4 text-white sm:p-5" aria-labelledby="part-request-banner-title">
        <h2 id="part-request-banner-title" className="text-lg font-semibold">Kerakli detal topilmadimi?</h2>
        <p className="mb-4 mt-1 text-sm text-slate-300">Sotuvchilarga so‘rov qoldiring — mos sotuvchilarga bir vaqtda yuboramiz.</p>
        <PartRequestForm key={`${selectedCar?.modelId || ''}:${selectedCar?.year || ''}:${debouncedQuery}`} compact initialQuery={debouncedQuery} initialCar={selectedCar} />
      </section>
    </div>
  </div>
  </>;
}
