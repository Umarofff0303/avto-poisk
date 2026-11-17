'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Car, Search, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { decodeVin as parseVinHelper } from '@/lib/vin-decoder';

export interface CarBrandItem {
  id: string;
  name: string;
  slug: string;
  models: CarModelItem[];
}

export interface CarModelItem {
  id: string;
  brandId: string;
  name: string;
  slug: string;
  years: number[];
  vinPrefixes: string[];
}

export interface SelectedCar {
  brandId?: string;
  brandName?: string;
  modelId?: string;
  modelName?: string;
  year?: number;
  vin?: string;
}

interface CarSelectorProps {
  onSelectCar: (car: SelectedCar | null) => void;
  initialCar?: SelectedCar | null;
  className?: string;
}

// ISO 3779 10th Character Year Code Map
const VIN_YEAR_MAP: Record<string, number> = {
  '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005,
  '6': 2006, '7': 2007, '8': 2008, '9': 2009,
  A: 2010, B: 2011, C: 2012, D: 2013, E: 2014,
  F: 2015, G: 2016, H: 2017, J: 2018, K: 2019,
  L: 2020, M: 2021, N: 2022, P: 2023, R: 2024,
  S: 2025, T: 2026,
};

// Default Uzbekistan Catalog fallback in dev
const DEFAULT_CATALOG: CarBrandItem[] = [
  {
    id: 'chevrolet',
    name: 'Chevrolet',
    slug: 'chevrolet',
    models: [
      { id: 'cobalt', brandId: 'chevrolet', name: 'Cobalt', slug: 'cobalt', years: [2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], vinPrefixes: ['XWB4', 'XWB5', 'KL1S'] },
      { id: 'gentra', brandId: 'chevrolet', name: 'Gentra / Lacetti', slug: 'gentra', years: [2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023], vinPrefixes: ['XWB3', 'KL1N'] },
      { id: 'nexia3', brandId: 'chevrolet', name: 'Nexia 3 (T250)', slug: 'nexia-3', years: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023], vinPrefixes: ['XWB1'] },
      { id: 'spark', brandId: 'chevrolet', name: 'Spark', slug: 'spark', years: [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022], vinPrefixes: ['XWB2', 'KL1M'] },
      { id: 'damas', brandId: 'chevrolet', name: 'Damas / Labo', slug: 'damas', years: [2000, 2005, 2010, 2015, 2018, 2020, 2022, 2024], vinPrefixes: ['XWB8', 'XWB9'] },
      { id: 'tracker', brandId: 'chevrolet', name: 'Tracker', slug: 'tracker', years: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], vinPrefixes: ['XWB7', 'KL1C'] },
      { id: 'onix', brandId: 'chevrolet', name: 'Onix', slug: 'onix', years: [2022, 2023, 2024, 2025, 2026], vinPrefixes: ['XWB6'] },
    ],
  },
  {
    id: 'daewoo',
    name: 'Daewoo',
    slug: 'daewoo',
    models: [
      { id: 'nexia1-2', brandId: 'daewoo', name: 'Nexia 1 / 2', slug: 'nexia', years: [1996, 2000, 2005, 2008, 2010, 2014, 2016], vinPrefixes: ['XWB11', 'KL1N'] },
      { id: 'matiz', brandId: 'daewoo', name: 'Matiz', slug: 'matiz', years: [2001, 2005, 2008, 2010, 2015, 2018], vinPrefixes: ['XWB12', 'KL1M'] },
    ],
  },
  {
    id: 'byd',
    name: 'BYD',
    slug: 'byd',
    models: [
      { id: 'song-plus', brandId: 'byd', name: 'Song Plus (DM-i / EV)', slug: 'song-plus', years: [2021, 2022, 2023, 2024, 2025, 2026], vinPrefixes: ['LGX'] },
      { id: 'chazor', brandId: 'byd', name: 'Chazor / Destroyer 05', slug: 'chazor', years: [2022, 2023, 2024, 2025, 2026], vinPrefixes: ['LGXC'] },
    ],
  },
  {
    id: 'hyundai',
    name: 'Hyundai',
    slug: 'hyundai',
    models: [
      { id: 'elantra', brandId: 'hyundai', name: 'Elantra', slug: 'elantra', years: [2015, 2018, 2020, 2022, 2024], vinPrefixes: ['KMH'] },
      { id: 'tucson', brandId: 'hyundai', name: 'Tucson', slug: 'tucson', years: [2016, 2019, 2021, 2023, 2025], vinPrefixes: ['KMHJ'] },
    ],
  },
  {
    id: 'kia',
    name: 'Kia',
    slug: 'kia',
    models: [
      { id: 'k5', brandId: 'kia', name: 'K5', slug: 'k5', years: [2020, 2021, 2022, 2023, 2024, 2025], vinPrefixes: ['KNA'] },
      { id: 'sportage', brandId: 'kia', name: 'Sportage', slug: 'sportage', years: [2018, 2020, 2022, 2024], vinPrefixes: ['KNAB'] },
    ],
  },
];

export function CarSelector({ onSelectCar, initialCar = null, className = '' }: CarSelectorProps) {
  const [mode, setMode] = useState<'DROPDOWN' | 'VIN'>('DROPDOWN');
  const [catalog, setCatalog] = useState<CarBrandItem[]>(DEFAULT_CATALOG);

  // Dropdown states
  const [selectedBrandId, setSelectedBrandId] = useState<string>(initialCar?.brandId || '');
  const [selectedModelId, setSelectedModelId] = useState<string>(initialCar?.modelId || '');
  const [selectedYear, setSelectedYear] = useState<number | ''>(initialCar?.year || '');

  // VIN states
  const [vinInput, setVinInput] = useState<string>(initialCar?.vin || '');
  const [vinError, setVinError] = useState<string | null>(null);
  const [vinDecodedCar, setVinDecodedCar] = useState<SelectedCar | null>(null);

  // Available models for selected brand
  const availableModels = useMemo(() => {
    const brand = catalog.find((b) => b.id === selectedBrandId);
    return brand ? brand.models : [];
  }, [catalog, selectedBrandId]);

  // Available years for selected model
  const availableYears = useMemo(() => {
    const model = availableModels.find((m) => m.id === selectedModelId);
    return model?.years && model.years.length > 0
      ? [...model.years].sort((a, b) => b - a)
      : Array.from({ length: 25 }, (_, i) => 2026 - i);
  }, [availableModels, selectedModelId]);

  // Fetch full catalog from API if available
  useEffect(() => {
    async function loadCatalog() {
      try {
        const res = await fetch('/api/cars/catalog');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setCatalog(data);
          }
        }
      } catch {
        // Use DEFAULT_CATALOG
      }
    }
    loadCatalog();
  }, []);

  // Handle Dropdown selection change
  useEffect(() => {
    if (mode === 'DROPDOWN') {
      if (selectedModelId) {
        const brand = catalog.find((b) => b.id === selectedBrandId);
        const model = availableModels.find((m) => m.id === selectedModelId);
        onSelectCar({
          brandId: brand?.id,
          brandName: brand?.name,
          modelId: model?.id,
          modelName: model?.name,
          year: typeof selectedYear === 'number' ? selectedYear : undefined,
        });
      } else {
        onSelectCar(null);
      }
    }
  }, [mode, selectedBrandId, selectedModelId, selectedYear, catalog, availableModels, onSelectCar]);

  // VIN Decoder logic
  const handleVinChange = (val: string) => {
    const cleanVin = val.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '').slice(0, 17);
    setVinInput(cleanVin);
    setVinError(null);

    if (cleanVin.length === 17) {
      decodeVin(cleanVin);
    } else {
      setVinDecodedCar(null);
      if (cleanVin.length > 0 && cleanVin.length < 17) {
        setVinError(`17 ta belgidan iborat VIN kod kiriting (${cleanVin.length}/17)`);
      }
    }
  };

  const decodeVin = (vin: string) => {
    // 1. Use dedicated Uzbekistan VIN decoder engine
    const parsed = parseVinHelper(vin);

    if (parsed.brandId && parsed.modelId) {
      const decoded: SelectedCar = {
        brandId: parsed.brandId,
        brandName: parsed.brandName,
        modelId: parsed.modelId,
        modelName: parsed.modelName,
        year: parsed.year,
        vin,
      };
      setVinDecodedCar(decoded);
      setVinError(null);
      onSelectCar(decoded);
      return;
    }

    // 2. Fallback to catalog vinPrefixes
    const decodedYear = parsed.year;
    let matchedBrand: CarBrandItem | undefined;
    let matchedModel: CarModelItem | undefined;

    for (const brand of catalog) {
      for (const model of brand.models) {
        const hasPrefix = model.vinPrefixes.some((prefix) =>
          vin.startsWith(prefix)
        );
        if (hasPrefix) {
          matchedBrand = brand;
          matchedModel = model;
          break;
        }
      }
      if (matchedModel) break;
    }

    if (matchedModel && matchedBrand) {
      const decoded: SelectedCar = {
        brandId: matchedBrand.id,
        brandName: matchedBrand.name,
        modelId: matchedModel.id,
        modelName: matchedModel.name,
        year: decodedYear,
        vin,
      };
      setVinDecodedCar(decoded);
      setVinError(null);
      onSelectCar(decoded);
    } else {
      // Recognized year, general VIN
      const genericDecoded: SelectedCar = {
        brandId: parsed.brandId,
        brandName: parsed.brandName,
        year: decodedYear,
        vin,
      };
      setVinDecodedCar(genericDecoded);
      setVinError(
        decodedYear
          ? `Ishlab chiqarilgan yil aniqlandi: ${decodedYear}-yil (${parsed.brandName || 'Xorijiy'}), biroq avtomobil modeli topilmadi. Modelni pastdan tanlang.`
          : 'VIN kod bo‘yicha avtomobil modeli topilmadi. Iltimos, pastdan modelni tanlang.'
      );
      onSelectCar(genericDecoded);
    }
  };

  const clearSelection = () => {
    setSelectedBrandId('');
    setSelectedModelId('');
    setSelectedYear('');
    setVinInput('');
    setVinDecodedCar(null);
    setVinError(null);
    onSelectCar(null);
  };

  return (
    <div className={`rounded-xl border border-white/[0.08] bg-[#121215] p-3.5 sm:p-4 ${className}`}>
      {/* Mode Switcher Tabs */}
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
        <div className="flex items-center space-x-2 text-xs font-semibold text-zinc-200">
          <Car className="h-4 w-4 text-teal-300" />
          <span>Avtomobilni tanlang</span>
        </div>

        <div className="inline-flex shrink-0 rounded border border-white/[0.08] bg-[#09090b] p-0.5 font-mono text-[9px] font-medium sm:text-[10px]">
          <button
            type="button"
            onClick={() => setMode('DROPDOWN')}
            className={`rounded-md px-3 py-1 transition-all ${
              mode === 'DROPDOWN'
                ? 'bg-[#242427] text-teal-200'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Model bo‘yicha
          </button>
          <button
            type="button"
            onClick={() => setMode('VIN')}
            className={`rounded-md px-3 py-1 transition-all ${
              mode === 'VIN'
                ? 'bg-[#242427] text-teal-200'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            VIN kod orqali
          </button>
        </div>
      </div>

      {/* DROPDOWN MODE */}
      {mode === 'DROPDOWN' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Brand select */}
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-zinc-500">
              Brend
            </label>
            <select
              value={selectedBrandId}
              onChange={(e) => {
                setSelectedBrandId(e.target.value);
                setSelectedModelId('');
                setSelectedYear('');
              }}
              className="precision-input w-full rounded-lg px-3 py-2 text-xs font-medium text-zinc-100"
            >
              <option value="">Barcha brendlar</option>
              {catalog.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          {/* Model select */}
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-zinc-500">
              Model
            </label>
            <select
              value={selectedModelId}
              disabled={!selectedBrandId}
              onChange={(e) => {
                setSelectedModelId(e.target.value);
                setSelectedYear('');
              }}
              className="precision-input w-full rounded-lg px-3 py-2 text-xs font-medium text-zinc-100 disabled:opacity-40"
            >
              <option value="">
                {selectedBrandId ? 'Modelni tanlang' : 'Avval brendni tanlang'}
              </option>
              {availableModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
          </div>

          {/* Year select */}
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-zinc-500">
              Yil
            </label>
            <select
              value={selectedYear}
              disabled={!selectedModelId}
              onChange={(e) =>
                setSelectedYear(e.target.value ? parseInt(e.target.value, 10) : '')
              }
              className="precision-input w-full rounded-lg px-3 py-2 text-xs font-medium text-zinc-100 disabled:opacity-40"
            >
              <option value="">Barcha yillar</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}-yil
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* VIN MODE */}
      {mode === 'VIN' && (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wide text-zinc-500">
              17 belgili VIN kodni kiriting
            </label>
            <div className="relative">
              <input
                type="text"
                maxLength={17}
                value={vinInput}
                onChange={(e) => handleVinChange(e.target.value)}
                placeholder="Masalan: XWB4A31BDMA123456"
                className="precision-input w-full rounded-lg px-3.5 py-2.5 font-mono text-xs tracking-wider text-zinc-100 uppercase"
              />
              <span className="absolute right-3 top-2.5 text-xs font-semibold text-slate-400">
                {vinInput.length}/17
              </span>
            </div>
          </div>

          {/* Decoded VIN Preview */}
          {vinDecodedCar && vinDecodedCar.modelName && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/[0.08] p-3 text-emerald-300">
              <div className="flex items-center space-x-2">
                <Check className="h-5 w-5 text-emerald-400" />
                <span className="text-sm font-semibold">
                  {vinDecodedCar.brandName} {vinDecodedCar.modelName}{' '}
                  {vinDecodedCar.year ? `(${vinDecodedCar.year})` : ''}
                </span>
              </div>
              <span className="rounded border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wide text-emerald-300">
                Aniqlandi
              </span>
            </div>
          )}

          {vinError && (
            <div className="flex items-start space-x-2 rounded-lg border border-teal-400/20 bg-teal-400/[0.08] p-3 text-xs text-teal-100">
              <AlertCircle className="h-4 w-4 shrink-0 text-teal-300" />
              <span>{vinError}</span>
            </div>
          )}
        </div>
      )}

      {/* Clear filter button if something selected */}
      {(selectedModelId || vinInput) && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={clearSelection}
            className="inline-flex items-center space-x-1 text-xs text-zinc-500 transition-colors hover:text-zinc-200"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Tozalash</span>
          </button>
        </div>
      )}
    </div>
  );
}

