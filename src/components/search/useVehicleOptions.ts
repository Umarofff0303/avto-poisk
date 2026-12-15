import { useEffect, useState } from 'react';
import { z } from 'zod';
import type { CarModelOption } from './CarModelPicker';
import { modelSearchSchema } from './vehicleLookup';

const brandsSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string() })) });
type Brand = z.infer<typeof brandsSchema>['items'][number];

export function useVehicleOptions(open: boolean, initialQuery: string) {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [brand, setBrand] = useState<Brand>();
  const [query, setQuery] = useState(initialQuery);
  const [models, setModels] = useState<CarModelOption[]>([]);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const term = query.trim();

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setFailed(false);
    const timer = setTimeout(async () => {
      try {
        if (!term && !brand && !brands.length) {
          const res = await fetch('/api/cars/search?brands=1', { signal });
          if (!res.ok) throw new Error('brands');
          const data = brandsSchema.parse(await res.json());
          if (!signal.aborted) setBrands(data.items);
          return;
        }
        if (!term && !brand) return;
        const params = new URLSearchParams({ q: term, offset: String(offset) });
        if (brand) params.set('brandId', brand.id);
        const res = await fetch(`/api/cars/search?${params}`, { signal });
        if (!res.ok) throw new Error('models');
        const result = modelSearchSchema.parse(await res.json());
        if (signal.aborted) return;
        setModels(previous => offset ? [...previous, ...result.items] : result.items);
        setMore(Boolean(result.hasMore));
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }, term && !offset ? 200 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, brand, brands.length, term, offset, retry]);

  function search(value: string, nextBrand: Brand | null = brand ?? null) {
    setQuery(value);
    if (value.trim() === term && nextBrand === (brand ?? null)) return;
    setBrand(nextBrand ?? undefined);
    setModels([]);
    setOffset(0);
    setMore(false);
  }
  return {
    query, search, brand, back: () => search('', null),
    brands: brand ? [] : brands.filter(item => item.name.toLowerCase().startsWith(term.toLowerCase())),
    models, more, busy, failed, next: () => setOffset(models.length), reload: () => setRetry(n => n + 1),
  };
}
