'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { REGIONS } from '@/lib/catalog';
import { useSession } from 'next-auth/react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestModal } from '@/components/requests/PartRequestModal';
import { useCatalogGarage, type GarageVehicle } from '@/context/useCatalogGarage';

const regionKey = 'avtopoisk_buyer_region';

interface CatalogState {
  region: string | null;
  setRegion: (value: string) => void;
  query: string;
  setQuery: (value: string) => void;
  selectedCar: SelectedCar | null;
  garageEntries: GarageVehicle[];
  selectCar: (car: SelectedCar | null) => void;
  activateGarageCar: (id: string) => void;
  removeGarageCar: (id: string) => void;
  openRequest: () => void;
  openRequestWithOptions: (options: { query?: string; images?: string[] }) => void;
}
const CatalogContext = createContext<CatalogState | null>(null);
export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('CatalogProvider is required');
  return context;
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [region, updateRegion] = useState<string | null>(null);
  const setRegion = useCallback((value: string) => {
    updateRegion(value);
    try {
      if (value) localStorage.setItem(regionKey, value);
      else localStorage.removeItem(regionKey);
    } catch { /* Keep the selection in memory. */ }
  }, []);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('region');
    let saved = '';
    try { saved = localStorage.getItem(regionKey) || ''; } catch { /* Storage may be disabled. */ }
    const value = fromUrl ?? saved;
    updateRegion(REGIONS.includes(value) ? value : '');
  }, []);

  const [query, setQuery] = useState('');
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestImages, setRequestImages] = useState<string[]>([]);
  const [requestQuery, setRequestQuery] = useState('');
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const { garageEntries, selectedCar, selectCar, activateGarageCar, removeGarageCar } = useCatalogGarage(userId, status);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get('q') || '');

    if (params.get('requestModal') === 'true') {
      setRequestOpen(true);
      params.delete('requestModal');
      const next = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`);
    }

    const urlModelId = params.get('modelId')?.trim();
    const urlYearRaw = Number(params.get('year'));
    const urlYear = Number.isInteger(urlYearRaw) && urlYearRaw >= 1950 && urlYearRaw <= 2100 ? urlYearRaw : undefined;

    if (urlModelId) {
      const controller = new AbortController();
      fetch(`/api/cars/search?id=${encodeURIComponent(urlModelId)}`, { signal: controller.signal, cache: 'force-cache' })
        .then(async (response) => (response.ok ? response.json() : null))
        .then((data) => {
          const item = data?.item as { id: string; name: string; brandId: string; brand: { id: string; name: string } } | undefined;
          if (!controller.signal.aborted && item) {
            selectCar({
              brandId: item.brand.id,
              brandName: item.brand.name,
              modelId: item.id,
              modelName: item.name,
              year: urlYear,
            });
          }
        })
        .catch(() => {});
      return () => controller.abort();
    }

  }, [selectCar]);

  const openRequest = useCallback(() => {
    setRequestQuery(query);
    setRequestImages([]);
    setRequestOpen(true);
  }, [query]);
  const openRequestWithOptions = useCallback((options: { query?: string; images?: string[] }) => {
    setRequestQuery(options.query || query);
    setRequestImages(options.images || []);
    setRequestOpen(true);
  }, [query]);

  return <CatalogContext.Provider value={{ region, setRegion, query, setQuery, selectedCar, garageEntries, selectCar, activateGarageCar, removeGarageCar, openRequest, openRequestWithOptions }}>
    {children}
    {requestOpen && <PartRequestModal isOpen onClose={() => setRequestOpen(false)} initialQuery={requestQuery} initialCar={selectedCar} initialImages={requestImages} />}
  </CatalogContext.Provider>;
}
