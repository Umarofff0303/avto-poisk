'use client';

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import nextDynamic from 'next/dynamic';
import { AlertCircle, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import type { SelectedCar } from '@/components/search/CarSelector';
import type { PartZoneId } from '@/lib/part-zones';
import type { SearchSuggestion } from '@/lib/search-types';
import { ListingCard, ListingItem } from '@/components/listings/ListingCard';
import { PartRequestModal } from '@/components/requests/PartRequestModal';
import { triggerHaptic } from '@/lib/tma-haptic';

const SpatialConfigurator = nextDynamic(
  () => import('@/components/3d/SpatialConfigurator').then((module) => module.SpatialConfigurator),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[min(88vh,960px)] min-h-[700px] place-items-center border-y border-white/10 bg-[#07080B] font-mono text-[9px] tracking-[0.2em] text-slate-600">
        PREPARING SPATIAL CATALOG
      </div>
    ),
  },
);

const REGIONS = [
  'Toshkent shahar',
  'Toshkent viloyati',
  'Samarqand',
  "Farg\u02BBona",
  'Andijon',
  'Namangan',
  'Buxoro',
  'Qashqadaryo',
  'Surxondaryo',
  'Xorazm',
  'Navoiy',
  'Jizzax',
  'Sirdaryo',
  "Qoraqalpog\u02BBiston",
];

const CONDITIONS = [
  { value: '', label: 'Barcha holatlar' },
  { value: 'NEW', label: 'Yangi' },
  { value: 'USED', label: 'Ishlatilgan' },
  { value: 'ORIGINAL', label: 'Original GM/OEM' },
  { value: 'ANALOG', label: 'Analog' },
];

const formatCount = (value: number) => new Intl.NumberFormat('uz-UZ').format(value);

export default function BuyerHomePage() {
  const { currency } = useCurrency();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<SearchSuggestion[]>([]);
  const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);
  const [selectedCar, setSelectedCar] = useState<SelectedCar | null>(null);
  const [showcaseKey, setShowcaseKey] = useState(0);
  const [activeZone, setActiveZone] = useState<PartZoneId>('all');
  const [zonePulseKey, setZonePulseKey] = useState(0);
  const [paintColor, setPaintColor] = useState('#aeb9c5');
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
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [imageAnalysisNote, setImageAnalysisNote] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsSectionRef = useRef<HTMLElement>(null);
  const lastVehicleKeyRef = useRef('');

  const handleCarSelect = useCallback((car: SelectedCar | null) => {
    setSelectedCar(car);
    const vehicleKey = car?.modelId ? `${car.brandId}:${car.modelId}:${car.year || ''}` : '';
    if (vehicleKey && vehicleKey !== lastVehicleKeyRef.current) {
      triggerHaptic('selection');
      setShowcaseKey((current) => current + 1);
    }
    lastVehicleKeyRef.current = vehicleKey;
  }, []);

  const handleZoneSelect = useCallback((zone: PartZoneId) => {
    triggerHaptic('selection');
    setActiveZone(zone);
    setZonePulseKey((current) => current + 1);
  }, []);

  const handleSuggestionSelect = useCallback((suggestion: SearchSuggestion) => {
    triggerHaptic('selection');
    setSearchQuery(suggestion.title);
    setDebouncedQuery(suggestion.title);
    setIsAutocompleteOpen(false);
  }, []);

  const scrollToResults = useCallback(() => {
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleImageSearch = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsAnalyzingImage(true);
    setImageAnalysisNote(null);
    triggerHaptic('medium');

    try {
      const formData = new FormData();
      formData.append('image', file);

      const res = await fetch('/api/ai/vision', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error('Rasm tahlilida xatolik yuz berdi');
      }

      const json = await res.json();
      const analysis = json.analysis;

      if (analysis) {
        triggerHaptic('success');
        const query = analysis.suggestedQuery || analysis.partNameUz;
        setSearchQuery(query);
        setDebouncedQuery(query);
        setImageAnalysisNote(
          `AI aniqladi: ${analysis.partNameUz} (${analysis.detectedCarModel || 'Universal'})`
        );
      }
    } catch (err: any) {
      console.warn('AI Vision search error:', err);
      setImageAnalysisNote('Rasm tahlilida xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
    } finally {
      setIsAnalyzingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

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
    const params = new URLSearchParams({ q: searchQuery, autocomplete: 'true', limit: '5' });
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (activeZone !== 'all') params.set('zone', activeZone);
    fetch('/api/search?' + params.toString(), {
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
  }, [searchQuery, selectedCar?.modelId, activeZone]);

  const loadListings = useCallback(async () => {
    setIsLoading(true);
    setSearchError(false);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
      if (activeZone !== 'all') params.set('zone', activeZone);
      if (selectedCondition) params.set('condition', selectedCondition);
      if (selectedRegion) params.set('region', selectedRegion);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      params.set('currency', currency);

      const res = await fetch('/api/search?' + params.toString());
      if (!res.ok) throw new Error('search failed');
      const data = await res.json();
      setListings(data.hits || []);
      setTotalHits(data.total || 0);
    } catch {
      setSearchError(true);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery, selectedCar, activeZone, selectedCondition, selectedRegion, minPrice, maxPrice, currency]);

  useEffect(() => { loadListings(); }, [loadListings]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDebouncedQuery(searchQuery);
    setIsAutocompleteOpen(false);
    searchInputRef.current?.blur();
  };

  const activeFilterCount = [activeZone !== 'all' ? activeZone : '', selectedCondition, selectedRegion, minPrice, maxPrice].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#07080B]">
      <section className="bg-[#07080B]">
        <div className="mx-auto flex max-w-[1920px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="font-mono text-[9px] tracking-[0.2em] text-slate-500">AVTOPOISK / SPATIAL PARTS CATALOG</p>
            <h1 className="mt-1 text-sm font-medium tracking-tight text-slate-200 sm:text-base">Avtomobilni tanlang. Detallarni tekshiring.</h1>
          </div>
          <div className="hidden items-center gap-2 font-mono text-[9px] text-slate-500 md:flex">
            <span className="h-1.5 w-1.5 bg-emerald-400" />
            LIVE SEARCH INDEX
          </div>
        </div>

        <SpatialConfigurator
          selectedCar={selectedCar}
          onCarSelect={handleCarSelect}
          showcaseKey={showcaseKey}
          searchQuery={searchQuery}
          onQueryChange={setSearchQuery}
          onSearchSubmit={(event) => { triggerHaptic('medium'); submitSearch(event); }}
          searchInputRef={searchInputRef}
          fileInputRef={fileInputRef}
          onImageSearch={handleImageSearch}
          isAnalyzingImage={isAnalyzingImage}
          imageAnalysisNote={imageAnalysisNote}
          suggestions={autocompleteSuggestions}
          isAutocompleteOpen={isAutocompleteOpen}
          onAutocompleteOpenChange={setIsAutocompleteOpen}
          onSuggestionSelect={handleSuggestionSelect}
          activeZone={activeZone}
          zonePulseKey={zonePulseKey}
          onZoneSelect={handleZoneSelect}
          activeListingsCount={totalHits}
          paintColor={paintColor}
          onPaintChange={setPaintColor}
          onViewResults={scrollToResults}
          onCreateRequest={() => setIsRequestModalOpen(true)}
        />
      </section>

      {/* ═══════════════════════════════════════
          LISTINGS SECTION
      ═══════════════════════════════════════ */}
      <section id="catalog-results" ref={resultsSectionRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6 lg:px-8">

        {/* Section header + filters */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white sm:text-2xl">
              {debouncedQuery ? `"${debouncedQuery}" natijalari` : 'Barcha e\'lonlar'}
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {isLoading ? 'Yuklanmoqda…' : searchError ? 'Xatolik yuz berdi' : formatCount(totalHits) + ' ta topildi'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors ${showFilters || activeFilterCount ? 'border-teal-500/40 bg-teal-500/10 text-teal-300' : 'border-white/10 text-zinc-400 hover:border-white/20 hover:text-white'}`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filtrlar
              {activeFilterCount ? <span className="rounded-full bg-teal-500 px-1.5 py-px text-xs font-bold text-zinc-950">{activeFilterCount}</span> : null}
            </button>
            {activeFilterCount > 0 ? (
              <button
                type="button"
              onClick={() => { setSelectedCondition(''); setSelectedRegion(''); setMinPrice(''); setMaxPrice(''); handleZoneSelect('all'); }}
                className="h-9 px-3 text-sm text-zinc-500 hover:text-white"
              >
                Tozalash
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-500 px-3 text-sm font-semibold text-zinc-950 hover:bg-teal-400"
            >
              Buyurtma <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Filter panel */}
        {showFilters ? (
          <div className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Holati</span>
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-zinc-200 focus:border-teal-500/50 focus:outline-none"
              >
                {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Hudud</span>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-zinc-200 focus:border-teal-500/50 focus:outline-none"
              >
                <option value="">Barcha hududlar</option>
                {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Min. narx ({currency})</span>
              <input
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value.replace(/[^\d.]/g, ''))}
                inputMode="decimal"
                placeholder="0"
                className="h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 font-mono text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-teal-500/50 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Maks. narx ({currency})</span>
              <input
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value.replace(/[^\d.]/g, ''))}
                inputMode="decimal"
                placeholder="—"
                className="h-10 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 font-mono text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-teal-500/50 focus:outline-none"
              />
            </label>
          </div>
        ) : null}

        {/* Results grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex min-h-[180px] animate-pulse gap-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
                <div className="h-24 w-24 shrink-0 rounded-lg bg-zinc-800" />
                <div className="flex flex-1 flex-col gap-3 py-1">
                  <div className="h-3 w-20 rounded bg-zinc-800" />
                  <div className="h-4 w-3/4 rounded bg-zinc-800" />
                  <div className="h-3 w-1/2 rounded bg-zinc-800" />
                  <div className="mt-auto h-8 w-2/3 rounded bg-zinc-800" />
                </div>
              </div>
            ))}
          </div>
        ) : searchError ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-10 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-zinc-600" />
            <p className="mt-3 text-sm text-zinc-400">Qidiruvni yuklab bo'lmadi.</p>
            <button type="button" onClick={loadListings} className="mt-3 text-sm font-semibold text-teal-400 hover:underline">
              Qayta urinish
            </button>
          </div>
        ) : listings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/10 p-12 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-zinc-600" />
            <h3 className="mt-4 text-lg font-semibold text-white">Hech narsa topilmadi</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-500">
              Buyurtma qoldiring — mos sotuvchilar narx taklif qilishadi.
            </p>
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(true)}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-teal-500 px-5 text-sm font-bold text-zinc-950 hover:bg-teal-400"
            >
              Buyurtma berish <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      <PartRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        initialQuery={searchQuery}
        initialCar={selectedCar}
      />
    </div>
  );
}
