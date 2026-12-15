import { z } from 'zod';
import type { SelectedCar } from './CarSelector';

export const modelSearchSchema = z.object({ hasMore: z.boolean().optional(), items: z.array(z.object({
  id: z.string(), brandId: z.string(), name: z.string(), slug: z.string(),
  years: z.array(z.number()).default([]), vinPrefixes: z.array(z.string()).default([]),
  brand: z.object({ id: z.string(), name: z.string(), slug: z.string() }),
})) });
const vinDecodeSchema = z.object({
  valid: z.boolean(), year: z.number().optional(), brandId: z.string().optional(),
  brandName: z.string().optional(), modelName: z.string().optional(), error: z.string().optional(),
});

export async function lookupVin(vin: string, signal: AbortSignal): Promise<{ car?: SelectedCar; query?: string; message: string }> {
  const response = await fetch('/api/vehicles/decode', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vin }), signal,
  });
  const parsed = vinDecodeSchema.parse(await response.json());
  if (!response.ok || !parsed.valid) return { message: parsed.error || 'VIN kodini tekshirib bo‘lmadi.' };
  const name = parsed.modelName?.replace(/\s*\([^)]*\)/g, '').split('/')[0].trim();
  if (!name || !parsed.brandId) {
    return { query: parsed.brandName?.split(' ')[0] || '', message: 'Model aniqlanmadi. Ro‘yxatdan tanlang.' };
  }
  const params = new URLSearchParams({ q: name, brandSlug: parsed.brandId });
  const models = await fetch(`/api/cars/search?${params}`, { signal });
  const { items } = modelSearchSchema.parse(await models.json());
  const match = items.find(item => item.name.toLowerCase() === name.toLowerCase());
  if (!match) return { query: name, message: 'Aniq moslik topilmadi. Modelni tanlang.' };
  return {
    car: { brandId: match.brand.id, brandName: match.brand.name, modelId: match.id, modelName: match.name, year: parsed.year, vin },
    message: 'Topilgan modelni tasdiqlang.',
  };
}
