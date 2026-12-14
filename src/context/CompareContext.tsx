'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';

const STORAGE_KEY = 'avtopoisk_compare_session_v1';
const MAX_COMPARE_ITEMS = 4;

export interface CompareItem {
  id: string;
  title: string;
  category: string | null;
  oemNumber: string | null;
  condition: string;
  priceUzs: number;
  priceUsd: number;
  carModels: string[];
  imageUrl: string | null;
  region: string | null;
  sellerName: string | null;
  deliveryAvailable: boolean;
}

interface CompareState {
  items: CompareItem[];
  ready: boolean;
  toggle: (item: CompareItem) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const CompareContext = createContext<CompareState | null>(null);

export function useCompare() {
  const value = useContext(CompareContext);
  if (!value) throw new Error('CompareProvider is required');
  return value;
}

function isCompareItem(value: unknown): value is CompareItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CompareItem>;
  return typeof item.id === 'string' && typeof item.title === 'string'
    && typeof item.priceUzs === 'number' && Number.isFinite(item.priceUzs)
    && typeof item.priceUsd === 'number' && Number.isFinite(item.priceUsd)
    && Array.isArray(item.carModels) && item.carModels.every(model => typeof model === 'string');
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(stored)) setItems(stored.filter(isCompareItem).slice(0, MAX_COMPARE_ITEMS));
    } catch { /* Comparison remains available in memory if session storage is disabled. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
    catch { /* Keep the current comparison in memory. */ }
  }, [items, ready]);

  const toggle = useCallback((item: CompareItem) => {
    setItems(current => {
      if (current.some(existing => existing.id === item.id)) return current.filter(existing => existing.id !== item.id);
      if (current.length >= MAX_COMPARE_ITEMS) {
        toast.error('Solishtirish uchun ko‘pi bilan 4 ta detal tanlanadi.');
        return current;
      }
      if (current.length && current[0].category !== item.category) {
        toast.error('Solishtirish uchun bir xil toifadagi detallarni tanlang.');
        return current;
      }
      return [...current, item];
    });
  }, []);
  const remove = useCallback((id: string) => setItems(current => current.filter(item => item.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  return <CompareContext.Provider value={{ items, ready, toggle, remove, clear }}>{children}</CompareContext.Provider>;
}
