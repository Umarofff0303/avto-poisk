'use client';

export const dynamic = 'force-dynamic';

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Command,
  MapPin,
  ScanLine,
  Search,
  Send,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { CarSelector, SelectedCar } from '@/components/search/CarSelector';
import { ListingCard, ListingItem } from '@/components/listings/ListingCard';
import { PartRequestModal } from '@/components/requests/PartRequestModal';
import { BentoGrid } from '@/components/magicui/bento-grid';
import { NumberTicker } from '@/components/magicui/number-ticker';
import { ShinyButton } from '@/components/magicui/shiny-button';
import { AnimatedList } from '@/components/magicui/animated-list';

const REGIONS = [
  'Toshkent shahar',
  'Toshkent viloyati',
  'Samarqand',
  'Farg‘ona',
  'Andijon',
  'Namangan',
  'Buxoro',
  'Qashqadaryo',
  'Surxondaryo',
  'Xorazm',
  'Navoiy',
  'Jizzax',
  'Sirdaryo',
  'Qoraqalpog‘iston',
];

const CONDITIONS = [
  { value: '', label: 'Barcha holatlar' },
  { value: 'NEW', label: 'Yangi' },
  { value: 'USED', label: 'Ishlatilgan' },
  { value: 'ORIGINAL', label: 'Original GM/OEM' },
  { value: 'ANALOG', label: 'Analog' },
];

interface SearchSuggestion {
  id: string;
  title: string;
  carModels?: string[];
  oemNumber?: string | null;
}

const quickQueries = ['kolodka', '96473229', 'фара', 'Gentra'] as const;
const POPULAR_BRANDS = [
  { name: 'Chevrolet', query: 'Chevrolet' },
  { name: 'BYD', query: 'BYD' },
  { name: 'Daewoo', query: 'Daewoo' },
  { name: 'Hyundai', query: 'Hyundai' },
  { name: 'Kia', query: 'Kia' },
  { name: 'Chery', query: 'Chery' },
  { name: 'Toyota', query: 'Toyota' },
] as const;
const formatCount = (value: number) => new Intl.NumberFormat('uz-UZ').format(value);

export default function BuyerHomePage() {
  const { currency } = useCurrency();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<SearchSuggestion[]>([]);
  const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<'part' | 'vehicle'>('part');
  const [selectedCar, setSelectedCar] = useState<SelectedCar | null>(null);
  const [selectedCondition, setSelectedCondition] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchError, setSearchError] = useState(false);
  const [searchSource, setSearchSource] = useState<'meilisearch' | 'database_fallback'>('meilisearch');
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = window.setTimeout(() => setDebouncedQuery(searchQuery), 250);
    return () => window.clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setAutocompleteSuggestions([]);
      setIsAutocompleteOpen(false);
      return;
    }

    const controller = new AbortController();
    fetch('/api/search?q=' + encodeURIComponent(searchQuery) + '&autocomplete=true&limit=5', {
      signal: controller.signal,
    })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setAutocompleteSuggestions(data.suggestions || []);
        setIsAutocompleteOpen(true);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setAutocompleteSuggestions([]);
      });

    return () => controller.abort();
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setIsAutocompleteOpen(false);
      }
    }

    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchMode('part');
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleShortcut);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleShortcut);
    };
  }, []);

  const loadListings = useCallback(async () => {
    setIsLoading(true);
    setSearchError(false);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
      if (selectedCondition) params.set('condition', selectedCondition);
      if (selectedRegion) params.set('region', selectedRegion);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      params.set('currency', currency);

      const res = await fetch('/api/search?' + params.toString());
      if (!res.ok) throw new Error('Qidiruv natijalarini olib bo‘lmadi');

      const data = await res.json();
      setListings(data.hits || []);
      setTotalHits(data.total || 0);
      if (data.source) setSearchSource(data.source);
    } catch (error) {
      console.error('Failed to load listings:', error);
      setSearchError(true);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery, selectedCar, selectedCondition, selectedRegion, minPrice, maxPrice, currency]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDebouncedQuery(searchQuery);
    setIsAutocompleteOpen(false);
    searchInputRef.current?.blur();
  };

  const activeFilterCount = [selectedCondition, selectedRegion, minPrice, maxPrice].filter(Boolean).length;
  const sourceLabel = isLoading ? 'YUKLANMOQDA' : searchError ? 'MAVJUD EMAS' : searchSource === 'meilisearch' ? 'QIDIRUV INDEKSI' : 'MA’LUMOTLAR BAZASI';

  return (
    <div className="min-h-screen bg-background carbon-telemetry-bg pb-12">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-9 sm:px-6 sm:pt-14 lg:px-8">
        <BentoGrid className="items-stretch lg:gap-5">
          <section className="lg:col-span-8">
            <div className="mb-8 lg:pr-12">
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-zinc-500 sm:text-[10px]">
                  <span className="h-2 w-2 rounded-full bg-teal-400 tachometer-live" />
                  AVTOPOISK <span className="text-zinc-700">/</span> QIDIRUV TERMINALI
                </div>
                <a
                  href="https://t.me/AvtoPoiskapp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-400 hover:bg-sky-500/20 hover:border-sky-500/50 transition-all active:scale-95"
                >
                  <Send className="h-3 w-3" />
                  <span>Telegram Bot: @AvtoPoiskapp</span>
                </a>
              </div>
              <h1 className="font-display text-[2.45rem] font-semibold leading-[1.06] tracking-display text-zinc-100 sm:text-5xl lg:text-[3.6rem]">
                Ehtiyot qismni <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-teal-400 to-emerald-400">aniq toping.</span>
              </h1>
              <p className="mt-4 max-w-lg text-[15px] leading-7 text-zinc-400">
                OEM raqami, detal nomi, avtomobil modeli yoki VIN orqali O‘zbekiston bozorini qidiring.
              </p>
            </div>

            <div ref={searchBoxRef} className="precision-card hud-glow relative rounded-3xl p-5 sm:p-7 border border-white/[0.12] bg-[#0d0e12]/90 backdrop-blur-md">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                    QIDIRUV
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">Qidiruv turini tanlang</p>
                </div>
                <div className="hidden items-center gap-1.5 border border-white/[0.08] bg-[#09090b] px-2 py-1.5 font-mono text-[10px] text-zinc-500 sm:flex">
                  <Command className="h-3 w-3" /> K
                </div>
              </div>

              <div className="relative mb-4 grid grid-cols-2 border border-white/[0.08] bg-[#09090b] p-1">
                <span className={'tab-indicator absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] bg-[#242427] ' + (searchMode === 'vehicle' ? 'is-vehicle' : '')} />
                <button
                  type="button"
                  onClick={() => setSearchMode('part')}
                  aria-pressed={searchMode === 'part'}
                  className={'relative z-10 flex items-center justify-center gap-2 px-3 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wide transition-colors ' + (searchMode === 'part' ? 'text-teal-200' : 'text-zinc-500 hover:text-zinc-300')}
                >
                  <Search className="h-3.5 w-3.5" /> Qism / OEM
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('vehicle')}
                  aria-pressed={searchMode === 'vehicle'}
                  className={'relative z-10 flex items-center justify-center gap-2 px-3 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wide transition-colors ' + (searchMode === 'vehicle' ? 'text-teal-200' : 'text-zinc-500 hover:text-zinc-300')}
                >
                  <ScanLine className="h-3.5 w-3.5" /> VIN / Avto
                </button>
              </div>

              {searchMode === 'part' ? (
                <form key="part-search" onSubmit={submitSearch} className="tab-panel-enter">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-300" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      onFocus={() => autocompleteSuggestions.length > 0 && setIsAutocompleteOpen(true)}
                      autoComplete="off"
                      placeholder="OEM kodi yoki detal nomi — masalan, 96473229 / kolodka"
                      className="precision-input h-14 w-full rounded-lg py-3 pl-10 pr-11 text-sm font-medium text-zinc-100 placeholder:text-zinc-500 sm:h-[60px] sm:pl-11"
                      aria-label="Ehtiyot qism yoki OEM kodi bo‘yicha qidirish"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Qidiruvni tozalash"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-500 transition-colors hover:text-zinc-100"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  {isAutocompleteOpen && autocompleteSuggestions.length > 0 ? (
                    <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-lg border border-white/[0.12] bg-[#18181b]">
                      <div className="border-b border-white/[0.08] px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">
                        Tezkor mosliklar
                      </div>
                      {autocompleteSuggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery(item.title);
                            setDebouncedQuery(item.title);
                            setIsAutocompleteOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 border-b border-white/[0.05] px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-white/[0.04]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-zinc-200">{item.title}</span>
                            {item.carModels?.length ? (
                              <span className="mt-0.5 block truncate text-[10px] text-zinc-500">{item.carModels.join(', ')}</span>
                            ) : null}
                          </span>
                          {item.oemNumber ? (
                            <span className="shrink-0 font-mono text-[10px] text-teal-200">{item.oemNumber}</span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  </div>
                  <ShinyButton type="submit" className="mt-3 h-12 w-full rounded-lg bg-teal-400 px-5 text-sm font-semibold text-zinc-950 hover:bg-teal-300 sm:w-auto">
                    Ehtiyot qism izlash <ArrowRight className="h-4 w-4" />
                  </ShinyButton>



                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="mr-1 font-mono text-[9px] uppercase tracking-wide text-zinc-600">Tezkor:</span>
                    {quickQueries.map((query) => (
                      <button
                        key={query}
                        type="button"
                        onClick={() => {
                          setSearchQuery(query);
                          setDebouncedQuery(query);
                          setIsAutocompleteOpen(false);
                        }}
                        className="border border-white/[0.08] px-2 py-1 font-mono text-[10px] text-zinc-400 transition-colors hover:border-teal-400/40 hover:text-teal-200"
                      >
                        {query}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/[0.08] pt-3">
                    <span className="mr-1 font-mono text-[9px] uppercase tracking-wide text-zinc-500">Mashhur Brendlar:</span>
                    {POPULAR_BRANDS.map((brand) => (
                      <button
                        key={brand.name}
                        type="button"
                        onClick={() => {
                          setSearchQuery(brand.query);
                          setDebouncedQuery(brand.query);
                        }}
                        className="car-brand-chip rounded-xl px-2.5 py-1 font-mono text-[10px] font-semibold text-zinc-300"
                      >
                        {brand.name}
                      </button>
                    ))}
                  </div>
                </form>
              ) : (
                <div key="vehicle-search" className="tab-panel-enter">
                  <CarSelector onSelectCar={setSelectedCar} initialCar={selectedCar} className="border-0 bg-transparent p-0" />
                </div>
              )}
            </div>
          </section>

          <aside className="flex flex-col gap-4 lg:col-span-4">
            <section className="precision-card flex-1 rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  <Activity className="h-3.5 w-3.5 text-teal-300" />
                  Bozor ko‘rsatkichi
                </div>
                <span className="flex items-center gap-1.5 font-mono text-[9px] text-emerald-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  {isLoading ? 'YANGILANMOQDA' : searchError ? 'ALOQA YO‘Q' : 'YANGILANDI'}
                </span>
              </div>

              <div className="border-b border-white/[0.08] pb-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400">Joriy so‘rovga mos takliflar</p>
                <div className="mt-1 flex items-end gap-2">
                  <NumberTicker value={searchError ? 0 : totalHits} className="font-display text-6xl font-semibold leading-none tracking-display text-zinc-100 tabular-nums" />
                  <span className="pb-1 font-mono text-[10px] text-zinc-500">e’lon</span>
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-white/[0.08] py-4">
                <div className="pr-3">
                  <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Ekranda</p>
                  <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-200">
                    {isLoading || searchError ? '—' : formatCount(listings.length)} <span className="text-[10px] font-normal text-zinc-500">ta</span>
                  </p>
                </div>
                <div className="pl-3">
                  <p className="font-mono text-[9px] uppercase tracking-wide text-zinc-600">Qidiruv manbasi</p>
                  <p className="mt-1 truncate font-mono text-[10px] font-semibold text-zinc-300">{sourceLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-white/[0.08] pt-3 text-[11px] text-zinc-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                <span className="truncate">{selectedRegion || 'Barcha hududlar'}</span>
                {selectedCar?.modelName ? (
                  <span className="ml-auto max-w-[45%] truncate border border-white/[0.08] px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">
                    {selectedCar.modelName}
                  </span>
                ) : null}
              </div>
            </section>

            <section className="rounded-2xl border border-white/[0.08] bg-[#161b1b] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-base font-semibold tracking-display text-zinc-100">Detal topilmadimi?</p>
                  <p className="mt-1 max-w-[240px] text-sm leading-6 text-zinc-400">
                    So‘rov yuboring — mos sotuvchilar narx taklif qilishadi.
                  </p>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-white/[0.08] bg-[#09090b] text-zinc-500">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
              </div>
              <ShinyButton onClick={() => setIsRequestModalOpen(true)} className="mt-5 h-11 w-full rounded-lg bg-teal-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-teal-300">
                Buyurtma berish <ArrowRight className="h-4 w-4" />
              </ShinyButton>
            </section>
          </aside>
        </BentoGrid>

        <section className="mt-8 sm:mt-10">
          <div className="mb-4 flex flex-col gap-4 border-b border-white/[0.08] pb-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-600">
                <span className="text-teal-300">01</span> / TA’MINOT LENTASI
              </div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-xl font-semibold tracking-display text-zinc-100 sm:text-2xl">Mos ehtiyot qismlar</h2>
                <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                  {isLoading ? 'Yuklanmoqda…' : searchError ? 'Natijalar yuklanmadi' : formatCount(totalHits) + ' ta natija'}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-600">
                Siz uchun mos e’lonlar · narxlar {currency}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((current) => !current)}
                aria-expanded={showFilters}
                className={'inline-flex h-9 items-center gap-2 border px-3 text-[11px] font-medium transition-colors ' + (showFilters || activeFilterCount ? 'border-teal-400/40 bg-teal-400/[0.08] text-teal-200' : 'border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-100')}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filtrlar {activeFilterCount ? <span className="font-mono text-teal-200">{activeFilterCount}</span> : null}
                <ChevronDown className={'h-3.5 w-3.5 transition-transform ' + (showFilters ? 'rotate-180' : '')} />
              </button>
              {(selectedCondition || selectedRegion || minPrice || maxPrice || selectedCar?.modelId) ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCondition('');
                    setSelectedRegion('');
                    setMinPrice('');
                    setMaxPrice('');
                    setSelectedCar(null);
                  }}
                  className="h-9 px-2 text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
                >
                  Tozalash
                </button>
              ) : null}
            </div>
          </div>

          {showFilters ? (
            <div className="mb-4 grid grid-cols-1 gap-3 border border-white/[0.08] bg-[#121215] p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="mb-1.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-500">Holati</span>
                <select value={selectedCondition} onChange={(event) => setSelectedCondition(event.target.value)} className="precision-input h-10 w-full rounded px-3 text-xs text-zinc-200">
                  {CONDITIONS.map((condition) => <option key={condition.value} value={condition.value}>{condition.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-500">Hudud</span>
                <select value={selectedRegion} onChange={(event) => setSelectedRegion(event.target.value)} className="precision-input h-10 w-full rounded px-3 text-xs text-zinc-200">
                  <option value="">Barcha hududlar</option>
                  {REGIONS.map((region) => <option key={region} value={region}>{region}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-500">Min. narx ({currency})</span>
                <input value={minPrice} onChange={(event) => setMinPrice(event.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="0" className="precision-input h-10 w-full rounded px-3 font-mono text-xs tabular-nums text-zinc-200 placeholder:text-zinc-700" />
              </label>
              <label className="block">
                <span className="mb-1.5 block font-mono text-[9px] uppercase tracking-wide text-zinc-500">Maks. narx ({currency})</span>
                <input value={maxPrice} onChange={(event) => setMaxPrice(event.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="—" className="precision-input h-10 w-full rounded px-3 font-mono text-xs tabular-nums text-zinc-200 placeholder:text-zinc-700" />
              </label>
            </div>
          ) : null}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className={'precision-card flex min-h-[190px] gap-4 p-4 ' + (item === 0 ? 'md:col-span-2' : '')}>
                  <div className="skeleton h-24 w-24 shrink-0 bg-zinc-800 sm:h-28 sm:w-28" />
                  <div className="flex flex-1 flex-col gap-3 py-1">
                    <div className="skeleton h-3 w-24 bg-zinc-800" />
                    <div className="skeleton h-4 w-3/4 bg-zinc-800" />
                    <div className="skeleton h-3 w-1/2 bg-zinc-800" />
                    <div className="mt-auto skeleton h-8 w-2/3 bg-zinc-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : searchError ? (
            <div role="alert" className="rounded-2xl border border-white/10 bg-surface p-8 text-center text-sm text-zinc-300">
              Qidiruvni yuklab bo‘lmadi. <button type="button" onClick={loadListings} className="font-semibold text-teal-300 underline underline-offset-4">Qayta urinish</button>
            </div>
          ) : listings.length > 0 ? (
            <AnimatedList className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {listings.map((listing, index) => (
                <ListingCard key={listing.id} listing={listing} featured={index === 0} />
              ))}
            </AnimatedList>
          ) : (
            <div className="border border-dashed border-white/[0.12] bg-[#121215] px-5 py-12 text-center sm:py-16">
              <AlertCircle className="mx-auto h-8 w-8 text-zinc-600" />
              <h3 className="mt-4 font-display text-lg font-semibold tracking-display text-zinc-100">Mos detal topilmadi</h3>
              <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-zinc-500">
                So‘rov yuboring — sotuvchilar kerakli qism bo‘yicha narx taklif qilishadi.
              </p>
              <button
                type="button"
                onClick={() => setIsRequestModalOpen(true)}
                className="mt-5 inline-flex h-10 items-center gap-2 bg-teal-400 px-4 text-xs font-bold text-zinc-950 transition-colors hover:bg-teal-300"
              >
                Buyurtma berish <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </div>

      <PartRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        initialQuery={searchQuery}
        initialCar={selectedCar}
      />
    </div>
  );
}
