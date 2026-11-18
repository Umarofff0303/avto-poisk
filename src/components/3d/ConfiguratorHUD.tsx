'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownToLine,
  ArrowRight,
  Camera,
  Car,
  ChevronDown,
  CircleDot,
  Cog,
  Disc3,
  Lightbulb,
  PanelsTopLeft,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { FormEvent, ChangeEvent, RefObject, useEffect, useRef, useState } from 'react';
import { CarSelector, SelectedCar } from '@/components/search/CarSelector';
import { PART_ZONES, PartZoneId } from '@/lib/part-zones';
import { SearchSuggestion } from '@/lib/search-types';

interface ConfiguratorHUDProps {
  selectedCar: SelectedCar | null;
  onCarSelect: (car: SelectedCar | null) => void;
  searchQuery: string;
  onQueryChange: (value: string) => void;
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onImageSearch: (event: ChangeEvent<HTMLInputElement>) => void;
  isAnalyzingImage: boolean;
  imageAnalysisNote: string | null;
  suggestions: SearchSuggestion[];
  isAutocompleteOpen: boolean;
  onAutocompleteOpenChange: (isOpen: boolean) => void;
  onSuggestionSelect: (suggestion: SearchSuggestion) => void;
  activeZone: PartZoneId;
  onZoneSelect: (zone: PartZoneId) => void;
  activeListingsCount: number;
  paintColor: string;
  onPaintChange: (color: string) => void;
  onViewResults: () => void;
  onCreateRequest: () => void;
}

const ZONE_ICONS: Record<PartZoneId, typeof CircleDot> = {
  all: CircleDot,
  engine: Cog,
  chassis: Cog,
  oil_filters: Cog,
  wheels: Disc3,
  brakes: CircleDot,
  body: PanelsTopLeft,
  electrics: Lightbulb,
};

const PAINT_FINISHES = [
  { name: 'Titanium silver', color: '#aeb9c5' },
  { name: 'Graphite', color: '#434b55' },
  { name: 'Race red', color: '#9f1d2b' },
  { name: 'Safety orange', color: '#ea580c' },
];

export function ConfiguratorHUD({
  selectedCar,
  onCarSelect,
  searchQuery,
  onQueryChange,
  onSearchSubmit,
  searchInputRef,
  fileInputRef,
  onImageSearch,
  isAnalyzingImage,
  imageAnalysisNote,
  suggestions,
  isAutocompleteOpen,
  onAutocompleteOpenChange,
  onSuggestionSelect,
  activeZone,
  onZoneSelect,
  activeListingsCount,
  paintColor,
  onPaintChange,
  onViewResults,
  onCreateRequest,
}: ConfiguratorHUDProps) {
  const searchRootRef = useRef<HTMLDivElement>(null);
  const [vehicleControlsOpen, setVehicleControlsOpen] = useState(true);

  useEffect(() => {
    setVehicleControlsOpen(!window.matchMedia('(max-width: 767px)').matches);
  }, []);

  useEffect(() => {
    const closeAutocompleteOutside = (event: MouseEvent) => {
      if (searchRootRef.current && !searchRootRef.current.contains(event.target as Node)) {
        onAutocompleteOpenChange(false);
      }
    };
    document.addEventListener('mousedown', closeAutocompleteOutside);
    return () => document.removeEventListener('mousedown', closeAutocompleteOutside);
  }, [onAutocompleteOpenChange]);

  const selectedZone = PART_ZONES.find((zone) => zone.id === activeZone) || PART_ZONES[0];
  const selectedVehicleName = selectedCar?.modelName
    ? `${selectedCar.brandName || ''} ${selectedCar.modelName}`.trim()
    : 'Avtomobil tanlanmagan';
  const visibleSuggestions = isAutocompleteOpen ? suggestions.slice(0, 5) : [];

  return (
    <div className="configurator-hud pointer-events-none absolute inset-0 z-20 text-white">
      <div className="pointer-events-auto absolute left-3 right-3 top-3 grid gap-2.5 xl:grid-cols-[minmax(320px,0.92fr)_minmax(360px,1.08fr)] sm:left-5 sm:right-5 sm:top-5">
        <details
          open={vehicleControlsOpen}
          onToggle={(event) => setVehicleControlsOpen(event.currentTarget.open)}
          className="group min-w-0 border border-white/10 bg-[#0b0d12]/90 p-3 backdrop-blur-xl sm:p-3.5"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/10 bg-white/[0.04]">
                <Car className="h-4 w-4 text-slate-300" />
              </span>
              <span className="min-w-0">
                <span className="block font-mono text-[9px] tracking-[0.16em] text-slate-500">VEHICLE SPECIFICATION</span>
                <span className="block truncate text-xs font-medium text-slate-100">{selectedVehicleName}{selectedCar?.year ? ` · ${selectedCar.year}` : ''}</span>
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 border-t border-white/10 pt-3">
            <CarSelector
              onSelectCar={onCarSelect}
              initialCar={selectedCar}
              className="configurator-vehicle-selector border-0 bg-transparent p-0"
            />
          </div>
        </details>

        <div ref={searchRootRef} className="relative min-w-0 border border-white/10 bg-[#0b0d12]/90 p-3 backdrop-blur-xl sm:p-3.5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <label htmlFor="studio-part-search" className="font-mono text-[9px] tracking-[0.16em] text-slate-500">
              PART NUMBER / OEM SEARCH
            </label>
            <div className="flex items-center gap-1.5 font-mono text-[9px] text-slate-500">
              <span className="h-1.5 w-1.5 bg-emerald-400" />
              LIVE CATALOG
            </div>
          </div>
          <form onSubmit={onSearchSubmit} className="flex min-w-0 gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="studio-part-search"
                ref={searchInputRef}
                value={searchQuery}
                onChange={(event) => onQueryChange(event.target.value)}
                onFocus={() => suggestions.length > 0 && onAutocompleteOpenChange(true)}
                autoComplete="off"
                placeholder="OEM raqami yoki ehtiyot qism nomi"
                className="h-10 w-full border border-white/15 bg-[#07080b] pl-10 pr-9 font-mono text-xs text-white placeholder:font-sans placeholder:text-slate-600 focus:border-[#EA580C] focus:outline-none"
                role="combobox"
                aria-haspopup="listbox"
                aria-autocomplete="list"
                aria-controls="studio-search-suggestions"
                aria-expanded={visibleSuggestions.length > 0}
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Qidiruv matnini tozalash"
                  onClick={() => {
                    onQueryChange('');
                    onAutocompleteOpenChange(false);
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 transition-colors hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onImageSearch} />
            <button
              type="button"
              title="Rasm orqali qidirish"
              aria-label="Rasm orqali qidirish"
              disabled={isAnalyzingImage}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.08] disabled:opacity-60 sm:w-auto sm:gap-2 sm:px-3"
            >
              <Camera className="h-4 w-4" />
              <span className="hidden text-xs font-medium sm:inline">{isAnalyzingImage ? 'Tahlil…' : 'Rasm'}</span>
            </button>
            <button
              type="submit"
              aria-label="Ehtiyot qism izlash"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 border border-[#EA580C] bg-[#EA580C] px-3 text-xs font-semibold text-white transition-colors hover:border-[#c2410c] hover:bg-[#c2410c] sm:px-4"
            >
              <span className="hidden sm:inline">Qidirish</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <AnimatePresence>
            {visibleSuggestions.length > 0 ? (
              <motion.div
                id="studio-search-suggestions"
                role="listbox"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute left-3 right-3 top-full z-40 mt-1 border border-white/10 bg-[#10141b] shadow-none sm:left-3.5 sm:right-3.5"
              >
                {visibleSuggestions.map((suggestion) => (
                  <button
                    key={suggestion.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => onSuggestionSelect(suggestion)}
                    className="flex w-full items-center justify-between gap-3 border-b border-white/[0.06] px-3 py-2.5 text-left last:border-0 hover:bg-white/[0.04]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-slate-100">{suggestion.title}</span>
                      {suggestion.carModels?.length ? <span className="mt-0.5 block truncate text-[10px] text-slate-500">{suggestion.carModels.join(', ')}</span> : null}
                    </span>
                    {suggestion.oemNumber ? <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">{suggestion.oemNumber}</span> : null}
                  </button>
                ))}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {imageAnalysisNote ? (
            <div className="mt-2 border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[10px] text-slate-300">
              <span className="mr-2 font-mono text-[#EA580C]">VISION</span>{imageAnalysisNote}
            </div>
          ) : null}
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5">
        <div className="mb-2 flex items-center justify-between gap-3 border border-white/10 bg-[#0b0d12]/90 px-3 py-2 backdrop-blur-xl sm:hidden">
          <span className="min-w-0 truncate text-[10px] text-slate-300">{selectedZone.fullLabel} · {selectedVehicleName}</span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-white">{new Intl.NumberFormat('uz-UZ').format(activeListingsCount)} items</span>
        </div>

        <div className="flex items-end justify-between gap-3">
          <nav aria-label="Ehtiyot qism zonalari" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto border border-white/10 bg-[#0b0d12]/90 p-1.5 backdrop-blur-xl sm:flex-wrap sm:flex-none sm:overflow-visible sm:p-2">
            {PART_ZONES.map((zone) => {
              const Icon = ZONE_ICONS[zone.id];
              const isActive = activeZone === zone.id;
              return (
                <motion.button
                  key={zone.id}
                  type="button"
                  layout
                  onClick={() => onZoneSelect(zone.id)}
                  aria-pressed={isActive}
                  className={`relative inline-flex h-9 shrink-0 items-center gap-2 border px-2.5 text-[10px] font-medium transition-colors sm:px-3 ${isActive ? 'border-[#EA580C] text-white' : 'border-transparent text-slate-400 hover:border-white/15 hover:text-white'}`}
                >
                  {isActive ? <motion.span layoutId="active-part-zone" className="absolute inset-0 bg-[#EA580C]" transition={{ type: 'spring', stiffness: 480, damping: 38 }} /> : null}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10 whitespace-nowrap">{zone.label}</span>
                </motion.button>
              );
            })}
          </nav>

          <aside className="hidden w-[250px] shrink-0 border border-white/10 bg-[#0b0d12]/90 p-3 backdrop-blur-xl sm:block">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[9px] tracking-[0.15em] text-slate-500">SELECTED PART ZONE</p>
                <p className="mt-1 truncate text-sm font-semibold text-white">{selectedZone.fullLabel}</p>
                <p className="mt-1 truncate text-[10px] text-slate-400">{selectedVehicleName}{selectedCar?.year ? ` · ${selectedCar.year}` : ''}</p>
              </div>
              <div className="text-right">
                <span className="block font-mono text-lg font-semibold tabular-nums text-white">{new Intl.NumberFormat('uz-UZ').format(activeListingsCount)}</span>
                <span className="block font-mono text-[8px] tracking-wider text-slate-500">MATCHING LISTINGS</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
              <div className="flex items-center gap-1.5" aria-label="Kuzov rangini tanlash">
                {PAINT_FINISHES.map((finish) => (
                  <button
                    key={finish.color}
                    type="button"
                    title={finish.name}
                    aria-label={`${finish.name} rangini tanlash`}
                    aria-pressed={paintColor === finish.color}
                    onClick={() => onPaintChange(finish.color)}
                    className={`h-4 w-4 border transition-transform ${paintColor === finish.color ? 'scale-110 border-white' : 'border-white/20 hover:border-white/60'}`}
                    style={{ backgroundColor: finish.color }}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                <button type="button" onClick={onViewResults} className="inline-flex h-7 items-center gap-1 border border-white/15 px-2 text-[9px] font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white">
                  <ArrowDownToLine className="h-3 w-3" /> Listings
                </button>
                <button type="button" onClick={onCreateRequest} className="inline-flex h-7 items-center gap-1 border border-[#EA580C]/70 bg-[#EA580C]/10 px-2 text-[9px] font-medium text-orange-100 transition-colors hover:bg-[#EA580C]/20">
                  <Plus className="h-3 w-3" /> So‘rov
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
