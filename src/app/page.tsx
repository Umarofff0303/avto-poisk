'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, SlidersHorizontal, X, ArrowUpDown, Shield, AlertCircle } from 'lucide-react';
import { useCurrency } from '@/context/CurrencyContext';
import { CarSelector, SelectedCar } from '@/components/search/CarSelector';
import { ListingCard, ListingItem } from '@/components/listings/ListingCard';
import { PartRequestModal } from '@/components/requests/PartRequestModal';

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
  { value: '', label: 'Barchasi' },
  { value: 'NEW', label: 'Yangi' },
  { value: 'USED', label: 'Ishlatilgan' },
  { value: 'ORIGINAL', label: 'Original GM/OEM' },
  { value: 'ANALOG', label: 'Dublikat / Analog' },
];

export default function BuyerHomePage() {
  const { currency } = useCurrency();

  // Search input state
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<any[]>([]);
  const [isAutocompleteOpen, setIsAutocompleteOpen] = useState(false);

  // Filter states
  const [selectedCar, setSelectedCar] = useState<SelectedCar | null>(null);
  const [selectedCondition, setSelectedCondition] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  // Listing data states
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [totalHits, setTotalHits] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [searchSource, setSearchSource] = useState<'meilisearch' | 'database_fallback'>('meilisearch');

  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Debounce search query
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Fast autocomplete fetch (<30ms via Meilisearch)
  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      const fetchAutocomplete = async () => {
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}&autocomplete=true&limit=5`);
          if (res.ok) {
            const data = await res.json();
            setAutocompleteSuggestions(data.suggestions || []);
            setIsAutocompleteOpen(true);
          }
        } catch {
          setAutocompleteSuggestions([]);
        }
      };
      fetchAutocomplete();
    } else {
      setAutocompleteSuggestions([]);
      setIsAutocompleteOpen(false);
    }
  }, [searchQuery]);

  // Click outside to close autocomplete
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setIsAutocompleteOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Main search listings loader
  const loadListings = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
      if (selectedCondition) params.set('condition', selectedCondition);
      if (selectedRegion) params.set('region', selectedRegion);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      params.set('currency', currency);

      const res = await fetch(`/api/search?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setListings(data.hits || []);
        setTotalHits(data.total || 0);
        if (data.source) setSearchSource(data.source);
      }
    } catch (err) {
      console.error('Failed to load listings:', err);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery, selectedCar, selectedCondition, selectedRegion, minPrice, maxPrice, currency]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 dark:bg-slate-950">
      {/* Hero Search Section */}
      <div className="border-b border-slate-200 bg-white px-4 py-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="flex flex-col space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              O‘zbekistondagi avto ehtiyot qismlari
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Meilisearch orqali o‘zbek va rus tillarida tezkor qidiruv (Cobalt, Gentra, Nexia, BYD)
            </p>
          </div>

          {/* Search Input Bar with Autocomplete Popup */}
          <div ref={searchBoxRef} className="relative">
            <div className="relative flex items-center">
              <Search className="absolute left-3.5 h-5 w-5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (autocompleteSuggestions.length > 0) setIsAutocompleteOpen(true);
                }}
                placeholder="Qism nomi yoki OEM raqami (masalan: kolodka, фара, 96473229)..."
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-10 text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-blue-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Instant Autocomplete dropdown (<30ms) */}
            {isAutocompleteOpen && autocompleteSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <div className="p-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Tezkor takliflar
                </div>
                {autocompleteSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSearchQuery(item.title);
                      setIsAutocompleteOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                      {item.carModels && item.carModels.length > 0 && (
                        <span className="ml-2 text-[11px] text-slate-500">
                          ({item.carModels.join(', ')})
                        </span>
                      )}
                    </div>
                    {item.oemNumber && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.oemNumber}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* VIN & Car Model Selector */}
          <CarSelector
            onSelectCar={(car) => setSelectedCar(car)}
            initialCar={selectedCar}
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto max-w-5xl px-4 py-5">
        {/* Filter Chips Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Topilgan: {totalHits} ta qism
            </span>
            {selectedCar?.modelName && (
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {selectedCar.brandName} {selectedCar.modelName}
              </span>
            )}
          </div>

          {/* Filter Drawer Toggle */}
          <div className="flex items-center space-x-2">
            <select
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <option value="">Barcha hududlar</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Listings Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : listings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          /* Empty state: No results found -> prompt part request */
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              Hech qanday ehtiyot qism topilmadi
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Qidiruv so‘zini o‘zgartirib ko‘ring yoki barcha sotuvchilarga to‘g‘ridan-to‘g‘ri so‘rov yuboring.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setIsRequestModalOpen(true)}
                className="inline-flex items-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-95"
              >
                Barcha sotuvchilarga so‘rov yuborish
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Part Request Modal */}
      <PartRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        initialQuery={searchQuery}
        initialCar={selectedCar}
      />
    </div>
  );
}

