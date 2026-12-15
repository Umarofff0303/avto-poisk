import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { meiliClient, LISTINGS_INDEX_NAME, isMeiliSearchHealthy, type ListingSearchDoc } from '@/lib/meilisearch';
import { prisma } from '@/lib/prisma';
import { normalizeSearchText } from '@/lib/transliteration';
import { buildCatalogDatabaseWhere, queryCatalogDatabase } from '@/lib/catalog-search-service';
import { getRedisClient } from '@/lib/redis';
import { getCatalogCategoryAliases } from '@/lib/catalog';
import { listingInclude, serializeListing } from '@/lib/listing-data';
import { getOrSetShortMemoryCache, withTimeout } from '@/lib/load-guard';

const QuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  modelId: z.string().max(100).optional(),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  condition: z.enum(['NEW', 'USED']).optional(),
  origin: z.enum(['ORIGINAL', 'ANALOG']).optional(),
  fitOnly: z.enum(['true', 'false']).optional(),
  region: z.string().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  minPrice: z.coerce.number().finite().min(0).optional(),
  maxPrice: z.coerce.number().finite().min(0).optional(),
  currency: z.enum(['UZS', 'USD']).default('UZS'),
  zone: z.enum(['all', 'engine', 'chassis', 'brakes', 'body', 'electrics', 'oil_filters', 'wheels', 'suspension', 'lights', 'filters']).optional(),
  delivery: z.enum(['true', 'false']).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'nearest']).default('newest'),
  limit: z.coerce.number().int().min(1).max(40).default(24),
  offset: z.coerce.number().int().min(0).max(1000).default(0),
  autocomplete: z.enum(['true', 'false']).optional(),
}).refine(data => data.minPrice === undefined || data.maxPrice === undefined || data.minPrice <= data.maxPrice, { message: 'Minimal narx maksimal narxdan katta bo‘lmasin.' });

export async function GET(req: NextRequest) {
  const parsed = QuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_FILTER', message: parsed.error.issues[0].message }, { status: 400 });
  const input = parsed.data;
  const { q, modelId, year, condition, region, minPrice, maxPrice, currency, sort, limit, offset } = input;
  const userCoords =
    input.lat !== undefined && input.lng !== undefined
      ? { lat: input.lat, lng: input.lng }
      : null;
  const query = normalizeSearchText(q);
  const aliases = getCatalogCategoryAliases(input.zone || null);
  const priceField = currency === 'USD' ? 'priceUsd' : 'priceUzs';

  const where: Prisma.ListingWhereInput = {
    status: 'ACTIVE',
    ...(modelId ? { compatibleModels: { some: {
      carModelId: modelId,
      status: input.fitOnly === 'true' ? 'CONFIRMED' as const : { not: 'INCOMPATIBLE' as const },
      ...(year ? { AND: [
        { OR: [{ yearFrom: null }, { yearFrom: { lte: year } }] },
        { OR: [{ yearTo: null }, { yearTo: { gte: year } }] },
        { OR: [
          { yearFrom: { not: null } }, { yearTo: { not: null } },
          { carModel: { OR: [{ years: { has: year } }, { years: { isEmpty: true } }] } },
        ] },
      ] } : {}),
    } } } : {}),
    ...(condition ? { condition } : {}),
    ...(input.origin ? { origin: input.origin } : {}),
    ...(region
      ? {
          seller: {
            OR: [
              { region: { contains: region.replace(/ viloyati| shahar/gi, '').trim(), mode: 'insensitive' } },
              { marketAddress: { contains: region.replace(/ viloyati| shahar/gi, '').trim(), mode: 'insensitive' } },
            ],
          },
        }
      : {}),
    ...(input.delivery === 'true' ? { deliveryAvailable: true } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined ? { [priceField]: { gte: minPrice, lte: maxPrice } } : {}),
    ...(aliases.length ? { AND: [{ OR: aliases.map(category => ({ category: { contains: category, mode: 'insensitive' as const } })) }] } : {}),
  };
  const cacheKey = `search:${req.nextUrl.searchParams.toString()}`;
  const buildSearchPayload = async () => {
    const applyDistanceSort = (hits: ReturnType<typeof serializeListing>[]) => {
      if (userCoords && (sort === 'nearest' || !req.nextUrl.searchParams.has('sort'))) {
        hits.sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999));
      }
      return hits;
    };
    const shapePayload = (hits: ReturnType<typeof serializeListing>[], total: number, source: string) => {
      const sorted = applyDistanceSort([...hits]);
      return input.autocomplete === 'true'
        ? { suggestions: sorted.map(hit => ({ id: hit.id, title: hit.title, oemNumber: hit.oemNumber, priceUzs: hit.priceUzs, priceUsd: hit.priceUsd, carModels: hit.carModels })), source }
        : { hits: sorted, total, source };
    };

    // Default catalog reads directly from the DB. Keyword search retains Meilisearch's synonyms.
    // New delivery/year filters use Prisma until every deployment has reindexed those attributes.
    if (q && input.delivery !== 'true' && !year && !input.origin && input.fitOnly !== 'true' && await isMeiliSearchHealthy()) {
      const filters = ['status = "ACTIVE"'];
      if (modelId) filters.push(`carModelIds = ${JSON.stringify(modelId)}`);
      if (condition) filters.push(`condition = ${JSON.stringify(condition)}`);
      if (region) filters.push(`region = ${JSON.stringify(region)}`);
      if (minPrice !== undefined) filters.push(`${priceField} >= ${minPrice}`);
      if (maxPrice !== undefined) filters.push(`${priceField} <= ${maxPrice}`);
      if (aliases.length) filters.push(`(${aliases.map(category => `category = ${JSON.stringify(category)}`).join(' OR ')})`);
      try {
        const result = await withTimeout(
          meiliClient.index(LISTINGS_INDEX_NAME).search<ListingSearchDoc>(query, {
            filter: filters.join(' AND '), limit, offset,
            sort: [sort === 'newest' ? 'createdAt:desc' : `${priceField}:${sort === 'price_asc' ? 'asc' : 'desc'}`],
          }),
          1500,
          'Meilisearch search'
        );
        // Hydrate seller location, delivery and current stock/price from the authoritative record.
        const authoritativeWhere = buildCatalogDatabaseWhere(q, where);
        const records = await prisma.listing.findMany({ where: { ...authoritativeWhere, id: { in: result.hits.map(hit => hit.id) } }, include: listingInclude });
        const byId = new Map(records.map(item => [item.id, serializeListing(item, userCoords, modelId)]));
        const hits = result.hits.flatMap(hit => { const current = byId.get(hit.id); return current ? [current] : []; });
        if (hits.length) return shapePayload(hits, Math.max(hits.length, (result.estimatedTotalHits ?? hits.length) - (result.hits.length - hits.length)), 'meilisearch');
        // Empty or stale indexes must not hide real listings: continue with DB search.
      } catch { /* Any index setting or service failure falls back to Prisma. */ }
    }
    const orderBy: Prisma.ListingOrderByWithRelationInput[] = [sort === 'newest' ? { createdAt: 'desc' } : { [priceField]: sort === 'price_asc' ? 'asc' : 'desc' }, { id: 'asc' }];
    const { total, records: items } = await queryCatalogDatabase({
      query: q,
      filters: where,
      orderBy,
      take: limit,
      skip: offset,
    });
    if (!total && q) {
      const redis = getRedisClient();
      if (redis) { void redis.lpush('avtopoisk:unmatched_queries', JSON.stringify({ q, time: Date.now() })).catch(() => {}); void redis.ltrim('avtopoisk:unmatched_queries', 0, 999).catch(() => {}); }
    }
    return shapePayload(items.map(item => serializeListing(item, userCoords, modelId)), total, 'database_fallback');
  };
  try {
    const payload = await getOrSetShortMemoryCache(cacheKey, 3000, buildSearchPayload);
    return NextResponse.json(payload);
  } catch (error) {
    console.error('[Search API]', error);
    return NextResponse.json({ error: 'SEARCH_UNAVAILABLE', message: 'E’lonlarni yuklab bo‘lmadi. Qayta urinib ko‘ring.' }, { status: 500 });
  }
}
