'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'avtopoisk_parts_list_v1';

export interface SavedPart {
  id: string;
  title: string;
  category?: string | null;
  oemNumber?: string | null;
  condition: string;
  priceUzs: number;
  priceUsd: number;
  images: string[];
  carModels?: string[];
}

interface PartListState {
  items: SavedPart[];
  ready: boolean;
  add: (part: SavedPart) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const PartListContext = createContext<PartListState | null>(null);

export function usePartList() {
  const value = useContext(PartListContext);
  if (!value) throw new Error('PartListProvider is required');
  return value;
}

function isSavedPart(value: unknown): value is SavedPart {
  if (!value || typeof value !== 'object') return false;
  const part = value as Partial<SavedPart>;
  return typeof part.id === 'string'
    && typeof part.title === 'string'
    && typeof part.condition === 'string'
    && typeof part.priceUzs === 'number'
    && Number.isFinite(part.priceUzs)
    && typeof part.priceUsd === 'number'
    && Number.isFinite(part.priceUsd)
    && Array.isArray(part.images)
    && part.images.every((image) => typeof image === 'string');
}

export function PartListProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<SavedPart[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(stored)) setItems(stored.filter(isSavedPart).slice(0, 100));
    } catch { /* A damaged or unavailable browser store must not block the catalog. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { /* The current tab still keeps the shortlist if storage is full or disabled. */ }
  }, [items, ready]);

  const add = useCallback((part: SavedPart) => {
    setItems((current) => current.some((item) => item.id === part.id)
      ? current
      : [...current, { ...part, images: part.images.slice(0, 3), carModels: part.carModels?.slice(0, 6) }]);
  }, []);
  const remove = useCallback((id: string) => setItems((current) => current.filter((item) => item.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  return <PartListContext.Provider value={{ items, ready, add, remove, clear }}>{children}</PartListContext.Provider>;
}
