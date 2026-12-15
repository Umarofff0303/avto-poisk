'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { z } from 'zod';

const STORAGE_KEY = 'avtopoisk_parts_list_v1';

export interface SavedPart {
  id: string;
  title: string;
  category?: string | null;
  oemNumber?: string | null;
  condition: string;
  origin?: 'ORIGINAL' | 'ANALOG' | null;
  priceUzs: number;
  priceUsd: number;
  images: string[];
  carModels?: string[];
}

export interface SavedPartSource {
  id: string;
  title: string;
  category?: string | null;
  oemNumber?: string | null;
  condition: string;
  origin?: 'ORIGINAL' | 'ANALOG' | null;
  priceUzs: number;
  priceUsd: number;
  images?: string[];
  carModels?: string[];
}

/** Converts a listing or map item into a normalized cart item payload. */
export function toSavedPart(source: SavedPartSource, fallbackModels?: string[]): SavedPart {
  return {
    id: source.id,
    title: source.title,
    category: source.category,
    oemNumber: source.oemNumber,
    condition: source.condition,
    origin: source.origin,
    priceUzs: source.priceUzs,
    priceUsd: source.priceUsd,
    images: source.images || [],
    carModels: source.carModels ?? fallbackModels,
  };
}

const SavedPartSchema = z.object({
  id: z.string(), title: z.string(), category: z.string().nullable().optional(),
  oemNumber: z.string().nullable().optional(), condition: z.string(),
  origin: z.enum(['ORIGINAL', 'ANALOG']).nullable().optional(),
  priceUzs: z.number().finite(), priceUsd: z.number().finite(),
  images: z.array(z.string()), carModels: z.array(z.string()).optional(),
});
const SavedListSchema = z.object({ items: z.array(SavedPartSchema) });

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
  return SavedPartSchema.safeParse(value).success;
}

function readGuestList(): SavedPart[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter(isSavedPart).slice(0, 100) : [];
  } catch { return []; }
}

function normalizeSavedPart(part: SavedPart): SavedPart {
  return { ...part, images: part.images.slice(0, 3), carModels: part.carModels?.slice(0, 6) };
}

export function PartListProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const [items, setItems] = useState<SavedPart[]>([]);
  const [ready, setReady] = useState(false);
  const ownerRef = useRef<string | null>(null);
  const versionRef = useRef(0);

  useEffect(() => {
    if (status === 'loading') return;
    if (!userId) {
      ownerRef.current = null;
      setItems(readGuestList());
      setReady(true);
      return;
    }
    if (ownerRef.current === userId) return;

    const version = ++versionRef.current;
    const controller = new AbortController();
    ownerRef.current = userId;
    setItems([]);
    setReady(false);

    async function loadAccountList() {
      try {
        const response = await fetch('/api/me/favorites', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('favorites');
        let saved = SavedListSchema.parse(await response.json()).items;
        const guestItems = readGuestList();
        const savedIds = new Set(saved.map(item => item.id));
        const pending = guestItems.filter(item => !savedIds.has(item.id));
        for (const part of pending) {
          const result = await fetch('/api/me/favorites', {
            method: 'PUT', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ listingId: part.id }), signal: controller.signal,
          });
          if (!result.ok) continue;
        }
        if (pending.length) {
          const refreshed = await fetch('/api/me/favorites', { signal: controller.signal, cache: 'no-store' });
          if (refreshed.ok) saved = SavedListSchema.parse(await refreshed.json()).items;
        }
        if (controller.signal.aborted || version !== versionRef.current) return;
        setItems(saved.map(normalizeSavedPart));
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* The server list remains authoritative. */ }
      } catch {
        if (controller.signal.aborted || version !== versionRef.current) return;
        setItems([]);
      } finally {
        if (!controller.signal.aborted && version === versionRef.current) setReady(true);
      }
    }
    void loadAccountList();
    return () => controller.abort();
  }, [userId, status]);

  useEffect(() => {
    if (!ready || status !== 'unauthenticated' || ownerRef.current) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Keep the current tab usable. */ }
  }, [items, ready, status]);

  const add = useCallback((part: SavedPart) => {
    const normalized = normalizeSavedPart(part);
    setItems(current => current.some(item => item.id === normalized.id) ? current : [...current, normalized].slice(-100));
    if (ownerRef.current) {
      void fetch('/api/me/favorites', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ listingId: part.id }) }).catch(() => {});
    }
  }, []);
  const remove = useCallback((id: string) => {
    setItems(current => current.filter(item => item.id !== id));
    if (ownerRef.current) {
      void fetch('/api/me/favorites', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ listingId: id }) }).catch(() => {});
    }
  }, []);
  const clear = useCallback(() => {
    setItems([]);
    if (ownerRef.current) {
      void fetch('/api/me/favorites', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) }).catch(() => {});
    }
  }, []);

  return <PartListContext.Provider value={{ items, ready, add, remove, clear }}>{children}</PartListContext.Provider>;
}
