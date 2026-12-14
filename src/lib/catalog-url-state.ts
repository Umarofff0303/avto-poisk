import { REGIONS, type CatalogCategory, type ListingCondition } from '@/lib/catalog';
import { parsePartZone } from '@/lib/part-zones';

export type CatalogSort = 'newest' | 'nearest' | 'price_asc' | 'price_desc';
export type CatalogViewMode = 'grid' | 'map';

export interface CatalogUrlFilters {
  q: string;
  modelId?: string;
  year?: number;
  zone: CatalogCategory;
  condition: Extract<ListingCondition, 'NEW' | 'USED'> | '';
  origin?: 'ORIGINAL' | 'ANALOG' | '';
  fitOnly?: boolean;
  region: string;
  minPrice: string;
  maxPrice: string;
  delivery: boolean;
  sort: CatalogSort;
  viewMode: CatalogViewMode;
}

const VALID_REGIONS = new Set<string>(REGIONS);
const VALID_SORTS = new Set<CatalogSort>(['newest', 'nearest', 'price_asc', 'price_desc']);

function parsePositivePriceInput(raw: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return '';
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? trimmed : '';
}

function parseYearInput(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) return undefined;
  return parsed;
}

/** Parses home catalog filters from URL search parameters with safe defaults. */
export function parseCatalogUrlFilters(params: URLSearchParams): CatalogUrlFilters {
  const q = (params.get('q') || '').trim().slice(0, 200);
  const rawModelId = (params.get('modelId') || '').trim();
  const modelId = rawModelId && rawModelId.length <= 100 ? rawModelId : undefined;
  const year = modelId ? parseYearInput(params.get('year')) : undefined;
  const zone = parsePartZone(params.get('zone'));
  const rawCondition = (params.get('condition') || '').trim();
  const legacyOrigin = rawCondition === 'ORIGINAL' || rawCondition === 'ANALOG' ? rawCondition : '';
  const condition = rawCondition === 'NEW' || rawCondition === 'USED' ? (rawCondition as Extract<ListingCondition, 'NEW' | 'USED'>) : '';
  const rawOrigin = (params.get('origin') || legacyOrigin).trim();
  const origin = rawOrigin === 'ORIGINAL' || rawOrigin === 'ANALOG' ? rawOrigin : '';
  const rawRegion = (params.get('region') || '').trim();
  const region = VALID_REGIONS.has(rawRegion) ? rawRegion : '';
  const minPrice = parsePositivePriceInput(params.get('minPrice'));
  const maxPrice = parsePositivePriceInput(params.get('maxPrice'));
  const delivery = params.get('delivery') === 'true';
  const rawSort = (params.get('sort') || '').trim() as CatalogSort;
  const sort = VALID_SORTS.has(rawSort) ? rawSort : 'newest';
  const viewMode: CatalogViewMode = params.get('view') === 'map' ? 'map' : 'grid';

  return {
    q,
    modelId,
    year,
    zone,
    condition,
    origin,
    fitOnly: params.get('fitOnly') === 'true',
    region,
    minPrice,
    maxPrice,
    delivery,
    sort,
    viewMode,
  };
}

/** Serializes non-default catalog filters into URL search parameters. */
export function buildCatalogUrlSearchParams(filters: CatalogUrlFilters): URLSearchParams {
  const params = new URLSearchParams();
  const q = filters.q.trim();
  if (q) params.set('q', q);
  if (filters.modelId) {
    params.set('modelId', filters.modelId);
    if (filters.year) params.set('year', String(filters.year));
  }
  if (filters.zone !== 'all') params.set('zone', filters.zone);
  if (filters.condition === 'NEW' || filters.condition === 'USED') params.set('condition', filters.condition);
  if (filters.origin) params.set('origin', filters.origin);
  if (filters.fitOnly) params.set('fitOnly', 'true');
  if (filters.region) params.set('region', filters.region);
  if (filters.minPrice) params.set('minPrice', filters.minPrice);
  if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
  if (filters.delivery) params.set('delivery', 'true');
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  if (filters.viewMode === 'map') params.set('view', 'map');
  return params;
}

/**
 * Builds a pre-filled /requests link carrying the buyer's active search query
 * and selected car model/year so empty searches convert cleanly without re-typing.
 */
export function buildRequestBridgeHref(options: {
  q?: string | null;
  modelId?: string | null;
  year?: number | null;
}): string {
  const params = new URLSearchParams();
  params.set('create', '1');
  const q = options.q?.trim().slice(0, 200);
  if (q) params.set('q', q);
  const modelId = options.modelId?.trim();
  if (modelId && modelId.length <= 100) {
    params.set('modelId', modelId);
    if (options.year && Number.isInteger(options.year) && options.year >= 1950 && options.year <= 2100) {
      params.set('year', String(options.year));
    }
  }
  return `/requests?${params.toString()}`;
}
