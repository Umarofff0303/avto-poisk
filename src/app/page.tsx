'use client';

export const dynamic = 'force-dynamic';

import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Search,
  Send,
  SlidersHorizontal,
  X,
  Camera,
  Sparkles,
} from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { CarSelector, SelectedCar } from '@/components/search/CarSelector';
import { ListingCard, ListingItem } from '@/components/listings/ListingCard';
import { PartRequestModal } from '@/components/requests/PartRequestModal';
import { triggerHaptic } from '@/lib/tma-haptic';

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

interface SearchSuggestion {
  id: string;
  title: string;
  carModels?: string[];
  oemNumber?: string | null;
}

const POPULAR_BRANDS = [
  { name: 'Chevrolet', badge: 'CH', color: 'from-amber-400 to-yellow-600', ring: 'hover:border-amber-400/40' },
  { name: 'BYD', badge: 'BYD', color: 'from-sky-400 to-blue-600', ring: 'hover:border-sky-400/40' },
  { name: 'Daewoo', badge: 'DW', color: 'from-blue-400 to-indigo-600', ring: 'hover:border-blue-400/40' },
  { name: 'Hyundai', badge: 'HY', color: 'from-cyan-400 to-blue-500', ring: 'hover:border-cyan-400/40' },
  { name: 'Kia', badge: 'KIA', color: 'from-rose-400 to-red-600', ring: 'hover:border-rose-400/40' },
  { name: 'Chery', badge: 'CHY', color: 'from-emerald-400 to-teal-600', ring: 'hover:border-emerald-400/40' },
  { name: 'Toyota', badge: 'TOY', color: 'from-red-400 to-rose-600', ring: 'hover:border-red-400/40' },
  { name: 'Nexia', badge: 'NEX', color: 'from-purple-400 to-indigo-600', ring: 'hover:border-purple-400/40' },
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
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [imageAnalysisNote, setImageAnalysisNote] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
      if (!res.ok) throw new Error('search failed');
      const data = await res.json();
      setListings(data.hits || []);
      setTotalHits(data.total || 0);
    } catch {
      setSearchError(true);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery, selectedCar, selectedCondition, selectedRegion, minPrice, maxPrice, currency]);

  useEffect(() => { loadListings(); }, [loadListings]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDebouncedQuery(searchQuery);
    setIsAutocompleteOpen(false);
    searchInputRef.current?.blur();
  };

  const activeFilterCount = [selectedCondition, selectedRegion, minPrice, maxPrice].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#09090b]">

      {/* ═══════════════════════════════════════
          HERO SECTION — full viewport height
      ═══════════════════════════════════════ */}
      <section className="relative flex min-h-[92vh] flex-col overflow-hidden">

        {/* Subtle radial gradient background */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 60% at 70% 50%, rgba(20,45,35,0.55) 0%, transparent 70%), ' +
              'radial-gradient(ellipse 50% 40% at 20% 80%, rgba(10,25,40,0.4) 0%, transparent 60%)',
          }}
        />

        {/* Car image — absolutely positioned, right side */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-[65%] lg:block"
          style={{ WebkitMaskImage: 'linear-gradient(to left, black 50%, transparent 100%)' }}
        >
          <div className="hero-car-3d h-full w-full">
            <Image
              src="/images/car-3d/bmw-anatomy.png"
              alt="Avtomobil anatomiyasi"
              fill
              priority
              className="object-contain object-right"
              sizes="65vw"
            />
          </div>
        </div>

        {/* Mobile car image — smaller, faded */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 right-0 z-0 h-[55vw] w-full opacity-20 lg:hidden"
          style={{ WebkitMaskImage: 'linear-gradient(to left, black 30%, transparent 100%)' }}
        >
          <Image
            src="/images/car-3d/bmw-anatomy.png"
            alt=""
            fill
            className="object-contain object-right-bottom"
            sizes="100vw"
          />
        </div>

        {/* Hero content */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 pb-16 pt-12 sm:px-6 lg:px-8">
          <div className="max-w-xl">

            {/* Badge */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-400 ring-1 ring-teal-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
                O'zbekiston №1 ehtiyot qismlar bozori
              </span>
              <a
                href="https://t.me/AvtoPoiskapp"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-400 ring-1 ring-sky-500/20 transition-colors hover:bg-sky-500/20"
              >
                <Send className="h-3 w-3" />
                @AvtoPoiskapp
              </a>
            </div>

            {/* Headline */}
            <h1 className="font-bold leading-tight tracking-tight text-white" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.75rem)', lineHeight: 1.1 }}>
              Ehtiyot qismni<br />
              <span className="text-teal-400">tez va arzon</span> toping.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-400 sm:text-lg">
              OEM raqami, detal nomi yoki mashina modeli bo'yicha O'zbekiston bozorini qidiring.
            </p>

            {/* Search box */}
            <div ref={searchBoxRef} className="relative mt-8">

              {/* Mode tabs */}
              <div className="mb-3 flex gap-1">
                <button
                  type="button"
                  onClick={() => { triggerHaptic('selection'); setSearchMode('part'); }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${searchMode === 'part' ? 'bg-teal-500/20 text-teal-300' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Qism / OEM
                </button>
                <button
                  type="button"
                  onClick={() => { triggerHaptic('selection'); setSearchMode('vehicle'); }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${searchMode === 'vehicle' ? 'bg-teal-500/20 text-teal-300' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Mashina bo'yicha
                </button>
              </div>

              {searchMode === 'part' ? (
                <form onSubmit={(e) => { triggerHaptic('medium'); submitSearch(e); }}>
                  <div className="relative flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onFocus={() => autocompleteSuggestions.length > 0 && setIsAutocompleteOpen(true)}
                        autoComplete="off"
                        placeholder="masalan: 96473229 yoki tormoz kolodka"
                        className="h-14 w-full rounded-xl border border-white/10 bg-white/5 pl-12 pr-28 text-sm text-white placeholder:text-zinc-500 backdrop-blur-md focus:border-teal-500/50 focus:bg-white/8 focus:outline-none transition-colors"
                      />
                      <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                        {searchQuery ? (
                          <button
                            type="button"
                            onClick={() => { triggerHaptic('light'); setSearchQuery(''); setImageAnalysisNote(null); }}
                            className="p-1 text-zinc-500 hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        ) : null}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleImageSearch}
                        />
                        <button
                          type="button"
                          title="Rasm yoki kamera orqali qidirish (AI Vision)"
                          disabled={isAnalyzingImage}
                          onClick={() => {
                            triggerHaptic('light');
                            fileInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-500/15 px-2.5 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/25 active:scale-95 transition-all"
                        >
                          {isAnalyzingImage ? (
                            <Sparkles className="h-3.5 w-3.5 animate-spin text-teal-400" />
                          ) : (
                            <Camera className="h-3.5 w-3.5" />
                          )}
                          <span className="hidden sm:inline">{isAnalyzingImage ? 'Tahlil…' : 'AI Rasm'}</span>
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="h-14 shrink-0 rounded-xl bg-teal-500 px-5 font-semibold text-zinc-950 transition-colors hover:bg-teal-400 active:scale-95"
                    >
                      <ArrowRight className="h-5 w-5" />
                    </button>
                  </div>

                  {/* AI Vision analysis toast */}
                  {imageAnalysisNote && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-teal-500/30 bg-teal-500/10 px-3.5 py-2 text-xs text-teal-300 animate-in fade-in">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-teal-400 shrink-0" />
                        <span>{imageAnalysisNote}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setImageAnalysisNote(null)}
                        className="text-zinc-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Autocomplete */}
                  {isAutocompleteOpen && autocompleteSuggestions.length > 0 ? (
                    <div className="absolute left-0 right-12 top-full z-30 mt-1 overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-2xl">
                      {autocompleteSuggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            setSearchQuery(item.title);
                            setDebouncedQuery(item.title);
                            setIsAutocompleteOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 border-b border-white/[0.05] px-4 py-3 text-left last:border-0 hover:bg-white/[0.04]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-zinc-200">{item.title}</span>
                            {item.carModels?.length ? (
                              <span className="mt-0.5 block truncate text-xs text-zinc-500">{item.carModels.join(', ')}</span>
                            ) : null}
                          </span>
                          {item.oemNumber ? (
                            <span className="shrink-0 font-mono text-xs text-teal-400">{item.oemNumber}</span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {/* Brand chips with visual badges */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {POPULAR_BRANDS.map((b) => (
                      <button
                        key={b.name}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSearchQuery(b.name);
                          setDebouncedQuery(b.name);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 py-1 pl-1.5 pr-3 text-xs font-medium text-zinc-300 transition-all ${b.ring} hover:bg-white/10 hover:text-white active:scale-95`}
                      >
                        <span className={`flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br ${b.color} text-[8px] font-bold text-zinc-950`}>
                          {b.badge.slice(0, 2)}
                        </span>
                        <span>{b.name}</span>
                      </button>
                    ))}
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
                  <CarSelector onSelectCar={setSelectedCar} initialCar={selectedCar} className="border-0 bg-transparent p-0" />
                  {selectedCar ? (
                    <button
                      type="button"
                      onClick={() => { loadListings(); }}
                      className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-500 font-semibold text-zinc-950 hover:bg-teal-400"
                    >
                      Qidirish <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              )}

            </div>

            {/* Stats row */}
            <div className="mt-6 flex flex-wrap items-center gap-6 text-sm text-zinc-500">
              <span>
                <strong className="text-white">{isLoading ? '...' : formatCount(totalHits)}</strong> ta e'lon
              </span>
              <span>•</span>
              <span>O'zbekiston bo'ylab yetkazib berish</span>
              <span>•</span>
              <span>OEM + Analog</span>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 animate-bounce text-zinc-600">
          <ChevronDown className="h-5 w-5" />
        </div>
      </section>

      {/* ═══════════════════════════════════════
          LISTINGS SECTION
      ═══════════════════════════════════════ */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">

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
                onClick={() => { setSelectedCondition(''); setSelectedRegion(''); setMinPrice(''); setMaxPrice(''); setSelectedCar(null); }}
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
