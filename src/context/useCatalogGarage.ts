'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import type { SelectedCar } from '@/components/search/CarSelector';

const LEGACY_KEY = 'avtopoisk_vehicle';
const GUEST_KEY = 'avtopoisk_garage_v1';

export interface GarageVehicle {
  id: string;
  modelId: string;
  modelName: string;
  brandId?: string;
  brandName?: string;
  year?: number;
  isActive: boolean;
}

const ServerVehicleSchema = z.object({
  id: z.string(), modelId: z.string(), modelName: z.string(), brandId: z.string(),
  brandName: z.string(), year: z.number().nullable(), isActive: z.boolean(),
});
const ServerListSchema = z.object({ items: z.array(ServerVehicleSchema) });
const ServerItemSchema = z.object({ item: ServerVehicleSchema });

function isGarageVehicle(value: unknown): value is GarageVehicle {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<GarageVehicle>;
  return typeof item.id === 'string' && typeof item.modelId === 'string' && typeof item.modelName === 'string'
    && typeof item.isActive === 'boolean'
    && (item.year === undefined || (typeof item.year === 'number' && item.year >= 1950 && item.year <= 2100));
}

function selectedCar(vehicle: GarageVehicle | undefined): SelectedCar | null {
  if (!vehicle) return null;
  return { modelId: vehicle.modelId, modelName: vehicle.modelName, brandId: vehicle.brandId, brandName: vehicle.brandName, year: vehicle.year };
}

function normalizeServerVehicle(vehicle: z.infer<typeof ServerVehicleSchema>): GarageVehicle {
  const { year, ...rest } = vehicle;
  return { ...rest, ...(year === null ? {} : { year }) };
}

function readGuestGarage(): GarageVehicle[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(GUEST_KEY) || 'null');
    if (Array.isArray(stored)) return stored.filter(isGarageVehicle).slice(0, 10);
    const legacy: unknown = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    if (legacy && typeof legacy === 'object' && 'modelId' in legacy && 'modelName' in legacy
      && typeof legacy.modelId === 'string' && typeof legacy.modelName === 'string') {
      const car = legacy as SelectedCar;
      return [{ id: 'local-legacy', modelId: legacy.modelId, modelName: legacy.modelName,
        ...(typeof car.brandId === 'string' ? { brandId: car.brandId } : {}),
        ...(typeof car.brandName === 'string' ? { brandName: car.brandName } : {}),
        ...(typeof car.year === 'number' ? { year: car.year } : {}), isActive: true }];
    }
  } catch { /* Invalid browser storage is ignored. */ }
  return [];
}

function persistGuestGarage(entries: GarageVehicle[]) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(entries));
    const active = entries.find(entry => entry.isActive);
    if (active) localStorage.setItem(LEGACY_KEY, JSON.stringify(selectedCar(active)));
    else localStorage.removeItem(LEGACY_KEY);
  } catch { /* In-memory garage remains usable when browser storage is disabled. */ }
}

export function useCatalogGarage(userId: string | undefined, sessionStatus: 'loading' | 'authenticated' | 'unauthenticated') {
  const [garageEntries, setGarageEntries] = useState<GarageVehicle[]>([]);
  const [activeCar, setActiveCar] = useState<SelectedCar | null>(null);
  const [ready, setReady] = useState(false);
  const entriesRef = useRef<GarageVehicle[]>([]);
  const ownerRef = useRef<string | null>(null);
  const loadVersion = useRef(0);

  const replaceGarage = useCallback((entries: GarageVehicle[]) => {
    entriesRef.current = entries;
    setGarageEntries(entries);
    setActiveCar(selectedCar(entries.find(entry => entry.isActive)));
    if (!ownerRef.current) persistGuestGarage(entries);
  }, []);

  useEffect(() => {
    replaceGarage(readGuestGarage());
    setReady(true);
  }, [replaceGarage]);

  useEffect(() => {
    if (!ready || sessionStatus === 'loading') return;
    if (!userId) {
      if (ownerRef.current) {
        ownerRef.current = null;
        replaceGarage(readGuestGarage());
      }
      return;
    }
    if (ownerRef.current === userId) return;

    const version = ++loadVersion.current;
    const controller = new AbortController();
    ownerRef.current = userId;
    setGarageEntries([]);
    entriesRef.current = [];
    setActiveCar(null);

    async function synchronize() {
      try {
        const response = await fetch('/api/me/garage', { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('garage');
        let result = ServerListSchema.parse(await response.json());
        const guestEntries = readGuestGarage().filter(entry => entry.id.startsWith('local-'));
        for (const entry of guestEntries) {
          const alreadySaved = result.items.some(saved => saved.modelId === entry.modelId && saved.year === (entry.year ?? null));
          if (alreadySaved) continue;
          const saved = await fetch('/api/me/garage', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ carModelId: entry.modelId, year: entry.year ?? null, isActive: entry.isActive }), signal: controller.signal,
          });
          if (!saved.ok) continue;
        }
        if (guestEntries.length) {
          const refreshed = await fetch('/api/me/garage', { signal: controller.signal, cache: 'no-store' });
          if (refreshed.ok) result = ServerListSchema.parse(await refreshed.json());
        }
        if (controller.signal.aborted || version !== loadVersion.current) return;
        replaceGarage(result.items.map(normalizeServerVehicle));
        try { localStorage.removeItem(GUEST_KEY); localStorage.removeItem(LEGACY_KEY); } catch { /* Server state is authoritative. */ }
      } catch {
        if (controller.signal.aborted || version !== loadVersion.current) return;
        ownerRef.current = null;
        replaceGarage(readGuestGarage());
      }
    }
    void synchronize();
    return () => controller.abort();
  }, [ready, userId, sessionStatus, replaceGarage]);

  const selectCar = useCallback((car: SelectedCar | null) => {
    const previous = entriesRef.current.find(entry => entry.isActive);
    let next = entriesRef.current.map(entry => ({ ...entry, isActive: false }));
    if (car?.modelId && car.modelName) {
      const existing = next.find(entry => entry.modelId === car.modelId && entry.year === car.year);
      const entry: GarageVehicle = existing
        ? { ...existing, isActive: true, modelName: car.modelName, brandId: car.brandId, brandName: car.brandName }
        : { id: `local-${crypto.randomUUID()}`, modelId: car.modelId, modelName: car.modelName, brandId: car.brandId, brandName: car.brandName, year: car.year, isActive: true };
      next = [entry, ...next.filter(item => item.id !== existing?.id)].slice(0, 10);
    }
    replaceGarage(next);
    if (!ownerRef.current) return;
    if (!car?.modelId) {
      if (previous && !previous.id.startsWith('local-')) void fetch(`/api/me/garage/${encodeURIComponent(previous.id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ isActive: false }) });
      return;
    }
    void fetch('/api/me/garage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ carModelId: car.modelId, year: car.year ?? null, isActive: true }) })
      .then(async response => response.ok ? ServerItemSchema.parse(await response.json()).item : null)
      .then(saved => {
        if (!saved) return;
        const normalized = normalizeServerVehicle(saved);
        replaceGarage(entriesRef.current.map(entry => entry.modelId === normalized.modelId && entry.year === normalized.year ? normalized : entry));
      }).catch(() => {});
  }, [replaceGarage]);

  const activateGarageCar = useCallback((id: string) => {
    const target = entriesRef.current.find(entry => entry.id === id);
    if (!target) return;
    replaceGarage(entriesRef.current.map(entry => ({ ...entry, isActive: entry.id === id })));
    if (ownerRef.current && !id.startsWith('local-')) void fetch(`/api/me/garage/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ isActive: true }) });
  }, [replaceGarage]);

  const removeGarageCar = useCallback((id: string) => {
    const removed = entriesRef.current.find(entry => entry.id === id);
    const remaining = entriesRef.current.filter(entry => entry.id !== id);
    if (removed?.isActive && remaining.length) remaining[0] = { ...remaining[0], isActive: true };
    replaceGarage(remaining);
    if (ownerRef.current && !id.startsWith('local-')) void fetch(`/api/me/garage/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (removed?.isActive && ownerRef.current && remaining[0] && !remaining[0].id.startsWith('local-')) {
      void fetch(`/api/me/garage/${encodeURIComponent(remaining[0].id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ isActive: true }) });
    }
  }, [replaceGarage]);

  return { garageEntries, selectedCar: activeCar, selectCar, activateGarageCar, removeGarageCar, garageReady: ready };
}
