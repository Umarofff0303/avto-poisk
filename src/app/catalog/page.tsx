'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ChevronDown,
  RotateCcw,
  Search,
  SearchX,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
  LocateFixed,
  Map as MapIcon,
  LayoutGrid,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCurrency } from '@/context/CurrencyContext';
import { useCatalog } from '@/context/CatalogContext';
import { CarSelector } from '@/components/search/CarSelector';
import { CatalogGarageBar } from '@/components/search/CatalogGarageBar';
import { Button } from '@/components/ui/Button';
import { RegionPicker } from '@/components/ui/RegionPicker';
import { CategoryIcon } from '@/components/search/CategoryIcon';
import { ListingCard, type ListingItem } from '@/components/listings/ListingCard';
import { CatalogMapView } from '@/components/map/CatalogMapView';
import { LISTING_CONDITIONS, type CatalogCategory } from '@/lib/catalog';
import { PART_ZONES, type PartZoneId } from '@/lib/part-zones';
import { findNearestMarket } from '@/lib/geo-map';
import {
  buildCatalogUrlSearchParams,
  buildRequestBridgeHref,
  parseCatalogUrlFilters,
  type CatalogSort,
  type CatalogViewMode,
} from '@/lib/catalog-url-state';
import { formatSpaceGroupedNumber } from '@/lib/format-price';

interface FilterOption<T extends string> {
  value: T;
  label: string;
  ariaLabel?: string;
}

const CONDITION_OPTIONS: FilterOption<'' | 'NEW' | 'USED'>[] = [
  { value: '', label: 'Barchasi', ariaLabel: 'Barcha qism holatlari' },
  { value: 'NEW', label: 'Yangi', ariaLabel: LISTING_CONDITIONS.NEW.label },
  { value: 'USED', label: 'B/U', ariaLabel: LISTING_CONDITIONS.USED.label },
];

const ORIGIN_OPTIONS: FilterOption<'' | 'ORIGINAL' | 'ANALOG'>[] = [
  { value: '', label: 'Barchasi', ariaLabel: 'Barcha kelib chiqishi' },
  { value: 'ORIGINAL', label: 'Original' },
  { value: 'ANALOG', label: 'Analog' },
];

function SegmentedRadioGroup<T extends string>({
  name,
  legend,
  value,
  options,
  onChange,
  className = '',
}: {
  name: string;
  legend: string;
  value: T;
  options: FilterOption<T>[];
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-xs font-semibold text-muted">{legend}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E4E7EC] bg-[#F7F8FA] p-1">
        {options.map((option) => {
          const active = value === option.value;
          return (
            <label
              key={option.value || 'all'}
              title={option.ariaLabel || option.label}
              className={`flex min-h-9 cursor-pointer items-center justify-center rounded-md px-1.5 text-center text-xs transition-colors focus-within:ring-2 focus-within:ring-[#164E63] ${
                active
                  ? 'bg-[#164E63] font-semibold text-white'
                  : 'font-medium text-[#586573] hover:bg-white hover:text-[#17212B]'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={active}
                aria-label={option.ariaLabel || option.label}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className="truncate">{option.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function CatalogCardSkeleton() {
  return <div className="animate-pulse overflow-hidden rounded border border-[var(--border)] bg-white">
    <div className="aspect-[4/3] bg-[#F0F2F5]" />
    <div className="space-y-2 p-3"><div className="h-3 w-16 rounded bg-[#F0F2F5]" /><div className="h-4 w-full rounded bg-[#F0F2F5]" /><div className="h-4 w-3/4 rounded bg-[#F0F2F5]" /><div className="h-5 w-28 rounded bg-[#F0F2F5]" /><div className="h-9 rounded bg-[#F0F2F5]" /></div>
  </div>;
}

function BuyerCatalogContent() {
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const initialFilters = useMemo(() => parseCatalogUrlFilters(new URLSearchParams(searchParamsString)), [searchParamsString]);

  const { query, setQuery, selectedCar, selectCar, openRequest, region: savedRegion, setRegion } = useCatalog();
  const { currency } = useCurrency();

  const [debouncedQuery, setDebouncedQuery] = useState(initialFilters.q);
  const [category, setCategory] = useState<CatalogCategory>(initialFilters.zone);
  const [condition, setCondition] = useState<Extract<keyof typeof LISTING_CONDITIONS, 'NEW' | 'USED'> | ''>(initialFilters.condition);
  const [origin, setOrigin] = useState<'ORIGINAL' | 'ANALOG' | ''>(initialFilters.origin || '');
  const [fitOnly, setFitOnly] = useState(Boolean(initialFilters.modelId && initialFilters.fitOnly));
  const region = savedRegion ?? initialFilters.region;
  const [minPrice, setMinPrice] = useState(initialFilters.minPrice);
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice);
  const [delivery, setDelivery] = useState(initialFilters.delivery);
  const [sort, setSort] = useState<CatalogSort>(initialFilters.sort);
  const [viewMode, setViewMode] = useState<CatalogViewMode>(initialFilters.viewMode);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const filtersPanel = useRef<HTMLElement>(null);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pagination, setPagination] = useState({ key: '', page: 0 });
  const filterSnapshot = useRef<{ region: string; userCoords: typeof userCoords; locationLabel: typeof locationLabel; sort: CatalogSort; query: string; category: CatalogCategory; condition: typeof condition; origin: typeof origin; minPrice: string; maxPrice: string; delivery: boolean; fitOnly: boolean } | null>(null);
  const filterHistoryEntry = useRef(false);

  useEffect(() => {
    if (!initialFilters.region) return;
    setRegion(initialFilters.region);
  }, [initialFilters.region, setRegion]);

  useEffect(() => {
    if (!region || !userCoords) return;
    setUserCoords(null);
    setLocationLabel(null);
    if (sort === 'nearest') setSort('newest');
  }, [region, userCoords, sort]);

  // Track URL updates written by this view so external navigation (Back/Forward/Links) stays distinguishable.
  const lastWrittenSearch = useRef<string | null>(null);
  const didMount = useRef(false);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      lastWrittenSearch.current = searchParamsString;
      if (initialFilters.q && initialFilters.q !== query) {
        setQuery(initialFilters.q);
      }
      return;
    }

    if (searchParamsString === lastWrittenSearch.current || searchParamsString !== new URLSearchParams(window.location.search).toString()) return;
    lastWrittenSearch.current = searchParamsString;

    setCategory(initialFilters.zone);
    setCondition(initialFilters.condition);
    setOrigin(initialFilters.origin || '');
    setFitOnly(initialFilters.fitOnly || false);
    setRegion(initialFilters.region);
    setMinPrice(initialFilters.minPrice);
    setMaxPrice(initialFilters.maxPrice);
    setDelivery(initialFilters.delivery);
    setSort(initialFilters.sort);
    setViewMode(initialFilters.viewMode);
    setQuery(initialFilters.q);
    setDebouncedQuery(initialFilters.q);

    if (initialFilters.modelId && selectedCar?.modelId !== initialFilters.modelId) {
      const controller = new AbortController();
      fetch(`/api/cars/search?id=${encodeURIComponent(initialFilters.modelId)}`, { signal: controller.signal, cache: 'force-cache' })
        .then(async (response) => (response.ok ? response.json() : null))
        .then((data) => {
          const item = data?.item as { id: string; name: string; brand: { id: string; name: string } } | undefined;
          if (!controller.signal.aborted && item) {
            selectCar({
              brandId: item.brand.id,
              brandName: item.brand.name,
              modelId: item.id,
              modelName: item.name,
              year: initialFilters.year,
            });
          }
        })
        .catch(() => {});
      return () => controller.abort();
    }
  }, [searchParamsString, initialFilters, query, selectCar, selectedCar?.modelId, setQuery, setRegion]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Keep active catalog filters synchronized in the URL so Back navigation preserves search results.
  useEffect(() => {
    // Keep the original URL until the mobile sheet is applied or dismissed.
    if (showFilters && filterHistoryEntry.current) return;
    const nextParams = buildCatalogUrlSearchParams({
      q: debouncedQuery,
      modelId: selectedCar?.modelId,
      year: selectedCar?.year,
      zone: category,
      condition,
      origin,
      fitOnly,
      region,
      minPrice,
      maxPrice,
      delivery,
      sort,
      viewMode,
    });
    const nextSearch = nextParams.toString();
    const currentSearch = new URLSearchParams(window.location.search).toString();
    if (nextSearch === currentSearch) return;
    lastWrittenSearch.current = nextSearch;
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  }, [debouncedQuery, selectedCar?.modelId, selectedCar?.year, category, condition, origin, fitOnly, region, minPrice, maxPrice, delivery, sort, viewMode, showFilters]);

  const handleGetLocation = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      toast.error('Qurilmangiz geolokatsiyani qo‘llab-quvvatlamaydi');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setRegion('');
        setUserCoords(coords);
        setSort('nearest');
        const nearest = findNearestMarket(coords.lat, coords.lng);
        if (nearest) {
          setLocationLabel(`${nearest.market.name} (~${nearest.distanceKm} km)`);
        } else {
          setLocationLabel('Mening lokatsiyam');
        }
        toast.success('Joylashuv aniqlandi, yaqin do‘konlar saralandi');
        setLocating(false);
      },
      (err) => {
        console.warn('Geolokatsiya olinmadi:', err);
        setLocating(false);
        toast.error('Geolokatsiyani aniqlab bo‘lmadi. Brauzerda joylashuv ruxsatini bering.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const vehicleKey = selectedCar?.modelId ? `${selectedCar.modelId}:${selectedCar.year}` : '';
  const previousVehicle = useRef(vehicleKey);
  useEffect(() => {
    if (previousVehicle.current && previousVehicle.current !== vehicleKey) setFitOnly(false);
    previousVehicle.current = vehicleKey;
  }, [vehicleKey]);

  const searchKey = useMemo(() => {
    const params = new URLSearchParams({ currency, sort, limit: '24' });
    if (debouncedQuery) params.set('q', debouncedQuery);
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    if (category !== 'all') params.set('zone', category);
    if (condition) params.set('condition', condition);
    if (origin) params.set('origin', origin);
    if (fitOnly) params.set('fitOnly', 'true');
    if (region) params.set('region', region);
    if (userCoords) {
      params.set('lat', String(userCoords.lat));
      params.set('lng', String(userCoords.lng));
    }
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (delivery) params.set('delivery', 'true');
    return params.toString();
  }, [debouncedQuery, selectedCar?.modelId, selectedCar?.year, currency, sort, category, condition, origin, fitOnly, region, userCoords, minPrice, maxPrice, delivery]);

  const page = pagination.key === searchKey ? pagination.page : 0;
  useEffect(() => {
    setLoading(true);
    setError('');
    const minValue = minPrice ? Number(minPrice) : undefined;
    const maxValue = maxPrice ? Number(maxPrice) : undefined;
    if ((minValue !== undefined && (!Number.isFinite(minValue) || minValue < 0))
      || (maxValue !== undefined && (!Number.isFinite(maxValue) || maxValue < 0))
      || (minValue !== undefined && maxValue !== undefined && minValue > maxValue)) {
      setError('Minimal narx maksimal narxdan katta bo‘lmasin.');
      setLoading(false);
      return;
    }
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
  }, [searchKey, page, retry, pagination.key, minPrice, maxPrice]);

  const categoryLabel = PART_ZONES.find(item => item.id === category)?.label;
  const selectCategory = (zone: PartZoneId) => {
    setCategory(zone);
  };

  const chips: { id: string; label: ReactNode; remove: () => void; description: string }[] = [];
  if (query.trim()) chips.push({ id: 'query', label: <span className="font-mono tabular-nums">{query.trim()}</span>, description: 'Qidiruvni olib tashlash', remove: () => { setQuery(''); setDebouncedQuery(''); } });
  if (selectedCar) chips.push({
    id: 'car', description: 'Avtomobil filtrini olib tashlash', remove: () => selectCar(null),
    label: <>{selectedCar.brandName} {selectedCar.modelName}{selectedCar.year && <span className="ml-1 font-mono tabular-nums">{selectedCar.year}</span>}{selectedCar.vin && <span className="ml-1 font-mono tabular-nums">· {selectedCar.vin}</span>}</>,
  });
  if (category !== 'all') chips.push({ id: 'category', label: categoryLabel, description: 'Toifa filtrini olib tashlash', remove: () => selectCategory('all') });
  if (condition) chips.push({ id: 'condition', label: LISTING_CONDITIONS[condition].label, description: 'Holat filtrini olib tashlash', remove: () => setCondition('') });
  if (origin) chips.push({ id: 'origin', label: origin === 'ORIGINAL' ? 'Original' : 'Analog', description: 'Kelib chiqishi filtrini olib tashlash', remove: () => setOrigin('') });
  if (fitOnly) chips.push({ id: 'fitOnly', label: 'Faqat tasdiqlangan moslik', description: 'Moslik filtrini olib tashlash', remove: () => setFitOnly(false) });
  if (region) chips.push({ id: 'region', label: region, description: 'Hudud filtrini olib tashlash', remove: () => setRegion('') });
  if (userCoords) {
    chips.push({
      id: 'gps',
      label: <span className="flex items-center gap-1 font-bold text-[var(--accent)]"><LocateFixed size={12} />{locationLabel || 'Yaqin do‘konlar'}</span>,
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
    setRegion('');
    setUserCoords(null);
    setLocationLabel(null);
    setQuery('');
    setDebouncedQuery('');
    selectCategory('all');
    setCondition('');
    setOrigin('');
    setFitOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setDelivery(false);
    setSort('newest');
  };
  const openFilters = () => {
    filterSnapshot.current = { region, userCoords, locationLabel, sort, query, category, condition, origin, minPrice, maxPrice, delivery, fitOnly };
    if (viewMode === 'map' || window.innerWidth < 1024) {
      window.history.pushState({ ...(window.history.state || {}), catalogFilterSheet: true }, '', window.location.href);
      filterHistoryEntry.current = true;
    }
    setShowFilters(true);
  };
  const restoreFilterSnapshot = useCallback(() => {
    const snapshot = filterSnapshot.current;
    if (!snapshot) return;
    setRegion(snapshot.region);
    setUserCoords(snapshot.userCoords);
    setLocationLabel(snapshot.locationLabel);
    setSort(snapshot.sort);
    setQuery(snapshot.query);
    setDebouncedQuery(snapshot.query.trim());
    setCategory(snapshot.category);
    setCondition(snapshot.condition);
    setOrigin(snapshot.origin);
    setMinPrice(snapshot.minPrice);
    setMaxPrice(snapshot.maxPrice);
    setDelivery(snapshot.delivery);
    setFitOnly(snapshot.fitOnly);
    filterSnapshot.current = null;
  }, [setRegion, setQuery]);
  const closeFilters = (apply = false) => {
    if (!apply) restoreFilterSnapshot();
    else filterSnapshot.current = null;
    setShowFilters(false);
    if (filterHistoryEntry.current) {
      filterHistoryEntry.current = false;
      if (apply) {
        const state = { ...window.history.state };
        delete state.catalogFilterSheet;
        window.history.replaceState(state, '', window.location.href);
      } else window.history.back();
    }
    filterButton.current?.focus();
  };
  const listingGrid = 'catalog-listing-grid';

  useEffect(() => {
    const handlePopState = () => {
      if (!showFilters) return;
      restoreFilterSnapshot();
      setShowFilters(false);
      filterHistoryEntry.current = false;
      filterButton.current?.focus();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showFilters, restoreFilterSnapshot]);

  useEffect(() => {
    if (!showFilters || (viewMode === 'grid' && window.innerWidth >= 1024)) return;
    const frame = window.requestAnimationFrame(() => filtersPanel.current?.querySelector<HTMLElement>('button, select, input')?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [showFilters, viewMode]);

  return (
    <>
    <CatalogGarageBar fitOnly={fitOnly} onFitOnlyChange={setFitOnly} />
    <div className={`marketplace-width pt-4 pb-24 ${viewMode === 'grid' ? 'catalog-layout' : 'flex flex-col gap-5'}`}>
      <button ref={filterButton} type="button" onClick={() => showFilters ? closeFilters(false) : openFilters()}
        aria-expanded={showFilters} aria-controls="catalog-filters"
        className={`flex h-11 items-center justify-center gap-2 rounded-md border border-[#E4E7EC] bg-white px-4 text-sm font-semibold hover:border-[#C9D0D8] ${viewMode === 'grid' ? 'lg:hidden' : 'self-start'}`}>
        <SlidersHorizontal size={17} aria-hidden="true" />Filtrlar{chips.length > 0 && <span className="font-mono tabular-nums">({chips.length})</span>}
        <ChevronDown size={16} aria-hidden="true" className={showFilters ? 'rotate-180' : ''} />
      </button>

      {showFilters && <button type="button" aria-label="Filtr oynasini yopish" onClick={() => closeFilters()} className="fixed inset-0 z-40 bg-[#182230]/35" tabIndex={-1} />}
      <aside ref={filtersPanel} id="catalog-filters" aria-label="E’lon filtrlari" role={showFilters ? 'dialog' : undefined} aria-modal={showFilters ? true : undefined}
        onKeyDown={event => {
          if (!showFilters || !event.currentTarget.contains(event.target as Node)) return;
          if (event.key === 'Escape') { event.preventDefault(); closeFilters(); return; }
          if (event.key !== 'Tab') return;
          const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]')).filter(item => item.tabIndex >= 0 && item.getClientRects().length > 0);
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}
        className={`catalog-filter-scroll w-full shrink-0 border border-[#E4E7EC] bg-white p-4 ${
          viewMode === 'grid'
            ? 'fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl pb-[calc(1rem+env(safe-area-inset-bottom,0px))] lg:static lg:z-10 lg:bottom-auto lg:max-h-none lg:overflow-visible lg:rounded-xl lg:pb-4'
            : 'fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl pb-[calc(1rem+env(safe-area-inset-bottom,0px))] lg:inset-x-4 lg:top-24 lg:bottom-auto lg:mx-auto lg:max-h-[calc(100dvh-7.5rem)] lg:max-w-md lg:rounded-xl lg:pb-4'
        } ${showFilters ? 'block' : viewMode === 'grid' ? 'hidden lg:block' : 'hidden'}`}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal size={16} aria-hidden="true" />Filtrlar</h2>
          <button type="button" onClick={() => closeFilters()} aria-label="Filtrlarni yopish" className={`${showFilters ? 'grid' : 'hidden'} size-11 place-items-center rounded-md text-muted hover:bg-slate-100`}><X size={18} /></button>
        </div>
        <section id="vehicle-selector" tabIndex={-1} aria-label="Avtomobil tanlash" className="scroll-mt-24">
          <CarSelector garage initialCar={selectedCar} onSelectCar={value => { selectCar(value); if (showFilters) closeFilters(true); }} />
        </section>

        <nav aria-label="Detal toifalari" className="mt-4 border-t border-[var(--border)] pt-3.5">
          <h2 className="mb-1.5 text-sm font-bold">Ehtiyot qism toifalari</h2>
          <ul className="space-y-0.5">
            {PART_ZONES.map(item => <li key={item.id}>
              <button type="button" aria-pressed={category === item.id} aria-controls="catalog-results" onClick={() => selectCategory(item.id)}
                className={`flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs font-semibold transition-colors ${category === item.id ? 'bg-[var(--accent-soft)] text-[var(--accent-hover)]' : 'text-muted hover:bg-slate-50 hover:text-foreground'}`}>
                <CategoryIcon category={item.id} className="h-5 w-5 shrink-0" /><span>{item.label}</span>
              </button>
            </li>)}
          </ul>
        </nav>

        <section aria-labelledby="additional-filters-title" className="mt-3.5 border-t border-[var(--border)] pt-3.5">
          <h2 id="additional-filters-title" className="mb-2.5 text-sm font-bold">Qo‘shimcha filtrlar</h2>
          <SegmentedRadioGroup
            name="condition"
            legend="Qism holati"
            value={condition}
            options={CONDITION_OPTIONS}
            onChange={setCondition}
          />
          <SegmentedRadioGroup
            name="origin"
            legend="Kelib chiqishi"
            value={origin}
            options={ORIGIN_OPTIONS}
            onChange={setOrigin}
            className="mt-3"
          />
          <div className="mt-3">
            <label className="mb-1.5 block text-xs font-semibold text-muted" htmlFor="filter-region">Hudud</label>
            <RegionPicker id="filter-region" value={region} onChange={setRegion} />
          </div>
          <fieldset className="mt-3">
            <legend className="text-xs font-semibold text-muted">Narx oralig‘i <span className="font-mono tabular-nums">({currency})</span></legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input aria-label="Minimal narx" type="number" min="0" step="any" value={minPrice} onChange={event => setMinPrice(event.target.value)} placeholder="Dan" className="catalog-input !h-10 !px-2.5 font-mono !text-sm tabular-nums" />
              <input aria-label="Maksimal narx" type="number" min="0" step="any" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} placeholder="Gacha" className="catalog-input !h-10 !px-2.5 font-mono !text-sm tabular-nums" />
            </div>
          </fieldset>
          <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-xs leading-5 text-muted"><input type="checkbox" checked={delivery} onChange={event => setDelivery(event.target.checked)} className="size-4 accent-primary" />Viloyatlarga yetkazib berish bor</label>
        </section>
        <div className="sticky bottom-0 -mx-4 mt-4 grid grid-cols-2 gap-2 border-t border-[#E4E7EC] bg-white px-4 py-3 lg:static lg:mx-0 lg:grid-cols-1 lg:px-0 lg:pb-0">
          <button type="button" onClick={clearFilters} className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-[#E4E7EC] text-sm font-semibold text-[#586573] hover:bg-[#F7F8FA]"><RotateCcw size={14} aria-hidden="true" />Tozalash</button>
          <button type="button" onClick={() => { closeFilters(true); document.getElementById('catalog-results')?.focus(); }} className={`min-h-10 rounded-md bg-[#164E63] text-sm font-bold text-white hover:bg-[#123F50] ${viewMode === 'grid' ? 'lg:hidden' : ''}`}>{formatSpaceGroupedNumber(total)} ta e’lonni ko‘rish</button>
        </div>
      </aside>

      <div className="min-w-0">
        <section id="catalog-search" tabIndex={-1} aria-labelledby="catalog-search-title" className="scroll-mt-24 rounded-xl border border-border bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h1 id="catalog-search-title" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight"><Search size={20} className="text-primary" aria-hidden="true" />Ehtiyot qismlar katalogi</h1>
          </div>
          {/* Compact region filter and proximity action */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,360px)_auto] sm:justify-between">
            <RegionPicker id="catalog-region-select" value={region} onChange={setRegion} />
            <button
              type="button"
              onClick={handleGetLocation}
              disabled={locating}
              title="Mening turgan joyimga eng yaqin do‘konlar va zapchastlarni ko‘rsatish"
              aria-label={locating ? 'Joylashuv aniqlanmoqda' : userCoords ? 'Yaqin atrofdagi do‘konlar faol' : 'Mening yaqinimdagi e’lonlarni ko‘rsatish'}
              className={`inline-flex h-11 min-w-10 items-center justify-center gap-1.5 rounded border px-2 text-xs font-bold transition-colors sm:min-w-[160px] sm:px-3 ${
                userCoords
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-hover)]'
                  : 'border-[var(--border)] bg-white text-muted hover:border-[var(--border-hover)] hover:bg-slate-50'
              }`}
            >
              <LocateFixed size={15} className="text-[var(--accent)]" aria-hidden="true" />
              <span className="hidden sm:inline">{locating ? 'Aniqlanmoqda…' : userCoords ? 'Yaqin atrof faol' : 'Mening yaqinimda'}</span>
            </button>
          </div>

          {chips.length > 0 && <div aria-label="Tanlangan filtrlar" className="mt-4 flex flex-wrap gap-2">
            {chips.map(chip => <button key={chip.id} type="button" onClick={chip.remove}
              className="inline-flex max-w-full items-center gap-1.5 rounded border border-[var(--border)] bg-[#F5F6F8] px-2 py-1.5 text-left text-xs text-muted hover:border-[var(--border-hover)] hover:bg-slate-100">
              <span className="sr-only">{chip.description}: </span><span className="min-w-0 break-words">{chip.label}</span><X size={13} aria-hidden="true" className="shrink-0" />
            </button>)}
          </div>}
        </section>

        <section id="catalog-results" tabIndex={-1} aria-label="E’lonlar" className="mt-4 min-w-0 scroll-mt-20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="break-words text-base font-bold">{category === 'all' ? 'Barcha ehtiyot qismlar' : categoryLabel}</h2>
              <span role="status" className="font-mono text-xs tabular-nums text-muted">{loading ? 'Qidirilmoqda…' : error ? '' : `${formatSpaceGroupedNumber(total)} ta e’lon topildi`}</span>
            </div>

            <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
              {/* View mode segmented control: Ro'yxat | Xarita */}
              <div className="flex items-center rounded-xl border border-[var(--border-hover)] bg-[#F0F2F5] p-0.5">
                <button
                  type="button"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold ${
                    viewMode === 'grid'
                      ? 'bg-white text-[#0A1F44]'
                      : 'text-[var(--muted)] hover:text-[#182230]'
                  }`}
                  title="Ro‘yxat ko‘rinishi"
                >
                  <LayoutGrid size={13} />
                  <span>Ro‘yxat</span>
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                  className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold ${
                    viewMode === 'map'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--muted)] hover:text-[#182230]'
                  }`}
                  title="Xarita ko‘rinishi"
                >
                  <MapIcon size={13} />
                  <span>Xarita</span>
                </button>
              </div>

              <select aria-label="Saralash" value={sort} onChange={event => setSort(event.target.value as CatalogSort)} className="h-11 w-full min-w-0 max-w-full rounded-lg border border-[var(--border)] bg-white px-2 text-xs text-muted sm:w-auto">
                <option value="newest">Eng yangi</option>
                <option value="nearest">Yaqin masofadagi</option>
                <option value="price_asc">Avval arzonlari</option>
                <option value="price_desc">Avval qimmatlari</option>
              </select>
            </div>
          </div>
          {error ? <div role="alert" className="rounded-md border border-red-200 bg-white p-5"><AlertCircle size={20} className="mb-2 text-red-700" /><p className="text-sm text-muted">{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 text-sm font-semibold underline">Qayta urinish</button></div>
            : loading && page === 0 ? <div role="status" aria-label="E’lonlar yuklanmoqda" className={listingGrid}>{Array.from({ length: 6 }, (_, i) => <CatalogCardSkeleton key={i} />)}</div>
            : viewMode === 'map' ? <CatalogMapView listings={listings} userCoords={userCoords} selectedRegion={region} query={debouncedQuery} category={category} modelId={selectedCar?.modelId} year={selectedCar?.year} condition={condition} origin={origin} fitOnly={fitOnly} minPrice={minPrice} maxPrice={maxPrice} currency={currency} delivery={delivery} />
            : listings.length ? <div className={listingGrid}>{listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} eager={index < 3} />)}</div>
            : <div className="flex flex-col items-center rounded-md border border-[var(--border)] bg-white px-5 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-md border border-[#E2E5EA] bg-[#F5F6F8] text-[#667085]">
                  <SearchX className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-bold text-[#182230]">Hozircha mos e’lon topilmadi</h3>
                <p className="mt-1 max-w-md text-sm text-[#667085]">
                  Filtrlarni o‘zgartiring yoki sotuvchilarga so‘rov yuboring.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  {selectedCar && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setFitOnly(false);
                        selectCar(null);
                      }}
                      className="px-4 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Avtomobilni tozalash</span>
                    </Button>
                  )}
                  {(fitOnly || chips.some(c => c.id !== 'car') || query.trim().length > 0) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        if (fitOnly) {
                          setFitOnly(false);
                          return;
                        }
                        clearFilters();
                        selectCar(null);
                      }}
                      className="px-4 text-xs text-[#182230]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{fitOnly ? 'Moslik filtrini o‘chirish' : 'Filtrni tozalash'}</span>
                    </Button>
                  )}
                  <Link
                    href={buildRequestBridgeHref({
                      q: debouncedQuery || query,
                      modelId: selectedCar?.modelId,
                      year: selectedCar?.year,
                    })}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-bold text-white hover:border-[var(--accent-hover)] hover:bg-[var(--accent-hover)]"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Barcha sotuvchilarga so‘rov yuborish</span>
                  </Link>
                </div>
              </div>}
          {!error && listings.length > 0 && listings.length < total && page < 41 && <button type="button" disabled={loading} onClick={() => setPagination({ key: searchKey, page: page + 1 })} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded border border-[var(--border)] bg-white text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">{loading ? 'Yuklanmoqda…' : 'Yana e’lonlarni ko‘rish'}<ChevronDown size={16} /></button>}
        </section>

        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded border border-[var(--border)] bg-white p-4 sm:p-5" aria-labelledby="part-request-banner-title">
          <div><h2 id="part-request-banner-title" className="text-base font-semibold text-[var(--foreground)]">Kerakli detal topilmadimi?</h2><p className="mt-1 text-sm text-[var(--muted)]">Mos sotuvchilarga so‘rov yuboring.</p></div>
          <button type="button" onClick={openRequest} className="inline-flex h-10 items-center gap-2 rounded bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"><Send size={15} />Detal so‘rash</button>
        </section>
      </div>
    </div>
    </>
  );
}

export default function BuyerHomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1536px] px-4 py-6 pb-20">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <CatalogCardSkeleton key={i} />
            ))}
          </div>
        </div>
      }
    >
      <BuyerCatalogContent />
    </Suspense>
  );
}
