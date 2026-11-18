'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { SelectedCar } from '@/components/search/CarSelector';
import { PartRequestModal } from '@/components/requests/PartRequestModal';

const STORAGE_KEY = 'avtopoisk_vehicle';
interface CatalogState {
  query: string;
  setQuery: (value: string) => void;
  selectedCar: SelectedCar | null;
  selectCar: (car: SelectedCar | null) => void;
  openRequest: () => void;
}
const CatalogContext = createContext<CatalogState | null>(null);
export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('CatalogProvider is required');
  return context;
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [query, setQuery] = useState('');
  const [selectedCar, setSelectedCar] = useState<SelectedCar | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get('q') || '');
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object' && 'modelId' in saved && typeof saved.modelId === 'string'
        && 'modelName' in saved && typeof saved.modelName === 'string') {
        const car = saved as SelectedCar;
        setSelectedCar({ modelId: car.modelId, modelName: car.modelName,
          brandId: typeof car.brandId === 'string' ? car.brandId : undefined,
          brandName: typeof car.brandName === 'string' ? car.brandName : undefined,
          year: typeof car.year === 'number' && car.year >= 1950 && car.year <= 2100 ? car.year : undefined,
          vin: typeof car.vin === 'string' && /^[A-HJ-NPR-Z0-9]{17}$/.test(car.vin) ? car.vin : undefined,
        });
      }
    } catch { /* Private mode or an invalid saved preference must not block search. */ }
  }, []);
  const selectCar = useCallback((car: SelectedCar | null) => {
    setSelectedCar(car);
    try {
      if (car?.modelId) localStorage.setItem(STORAGE_KEY, JSON.stringify(car));
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* Selection still works without persistent storage. */ }
  }, []);
  return <CatalogContext.Provider value={{ query, setQuery, selectedCar, selectCar, openRequest: () => setRequestOpen(true) }}>
    {children}
    {requestOpen && <PartRequestModal isOpen onClose={() => setRequestOpen(false)} initialQuery={query} initialCar={selectedCar} />}
  </CatalogContext.Provider>;
}
