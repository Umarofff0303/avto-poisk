import { MeiliSearch } from 'meilisearch';
import { buildSearchText } from '@/lib/transliteration';
import { getRedisClient } from '@/lib/redis';
import { AUTO_PARTS_SYNONYMS } from '@/lib/search-synonyms';
import { getOrSetShortMemoryCache, withTimeout } from '@/lib/load-guard';

export { AUTO_PARTS_SYNONYMS };

const MEILISEARCH_HOST = process.env.MEILISEARCH_HOST || 'http://127.0.0.1:7700';
const MEILISEARCH_API_KEY =
  process.env.MEILISEARCH_API_KEY ||
  process.env.MEILISEARCH_MASTER_KEY ||
  'avtopoisk_meili_master_key_123';

export const meiliClient = new MeiliSearch({
  host: MEILISEARCH_HOST,
  apiKey: MEILISEARCH_API_KEY,
});

export const LISTINGS_INDEX_NAME = 'listings';

/**
 * Initializes and configures the Meilisearch 'listings' index with:
 * - Searchable attributes
 * - Filterable attributes
 * - Sortable attributes
 * - Multi-language automotive synonyms
 */
export async function setupMeiliSearchIndex() {
  try {
    const index = meiliClient.index(LISTINGS_INDEX_NAME);

    // 1. Searchable attributes (ordered by relevance ranking)
    await index.updateSearchableAttributes([
      'title',
      'normalizedTitle',
      'searchText',
      'oemNumber',
      'carBrands',
      'carModels',
      'category',
      'description',
    ]);

    // 2. Filterable attributes for instant faceted search
    await index.updateFilterableAttributes([
      'carModelIds',
      'carBrands',
      'carModels',
      'condition',
      'origin',
      'region',
      'priceUzs',
      'priceUsd',
      'status',
      'sellerId',
      'category',
    ]);

    // 3. Sortable attributes
    await index.updateSortableAttributes(['priceUzs', 'priceUsd', 'createdAt']);

    // 4. Multi-language synonym dictionary
    await index.updateSynonyms(AUTO_PARTS_SYNONYMS);

    // 5. Typo tolerance configuration
    await index.updateTypoTolerance({
      enabled: true,
      minWordSizeForTypos: {
        oneTypo: 4,
        twoTypos: 8,
      },
    });

    // 6. Ranking rules for high relevancy
    await index.updateRankingRules([
      'words',
      'typo',
      'proximity',
      'attribute',
      'sort',
      'exactness',
    ]);

    console.log(`[Meilisearch] Index '${LISTINGS_INDEX_NAME}' successfully configured.`);
    return true;
  } catch (error) {
    console.warn('[Meilisearch] Could not configure index (server might be offline in dev):', error);
    return false;
  }
}

/**
 * Checks Meilisearch health status (cached briefly + timed out so stalled Meili never freezes search).
 */
export async function isMeiliSearchHealthy(): Promise<boolean> {
  try {
    return await getOrSetShortMemoryCache('meili:health', 5000, () =>
      withTimeout(meiliClient.isHealthy(), 1000, 'Meilisearch health').catch(() => false)
    );
  } catch {
    return false;
  }
}

export interface ListingSearchDoc {
  id: string;
  title: string;
  normalizedTitle?: string | null;
  searchText?: string;
  description?: string | null;
  oemNumber?: string | null;
  category?: string | null;
  condition: string;
  origin?: string | null;
  priceUsd: number;
  priceUzs: number;
  currency: string;
  images: string[];
  status: string;
  region?: string | null;
  sellerId: string;
  sellerName?: string | null;
  carBrands: string[];
  carModels: string[];
  carModelIds: string[];
  createdAt: number;
}

/**
 * Queue key for deferred Meilisearch synchronization
 */
export const MEILI_SYNC_QUEUE = 'queue:meili_sync';

/**
 * Indexes or updates a listing document in Meilisearch.
 * If Meilisearch is temporarily unreachable or fails, the document is queued
 * in Redis (`queue:meili_sync`) to prevent dual-write desynchronization.
 */
export async function indexListing(doc: ListingSearchDoc): Promise<boolean> {
  const enrichedDoc: ListingSearchDoc = {
    ...doc,
    searchText: doc.searchText || buildSearchText(doc),
  };

  try {
    const index = meiliClient.index(LISTINGS_INDEX_NAME);
    await withTimeout(
      index.addDocuments([enrichedDoc], { primaryKey: 'id' }),
      2000,
      'Meilisearch single index'
    );
    return true;
  } catch (error) {
    console.warn(`[Meilisearch] Failed direct indexing for listing ${doc.id}. Queuing to Redis:`, error);
    try {
      const redis = getRedisClient();
      if (redis) {
        if (redis.status === 'wait') {
          await redis.connect().catch(() => {});
        }
        await redis.rpush(MEILI_SYNC_QUEUE, JSON.stringify(enrichedDoc));
      }
    } catch (queueErr) {
      console.error('[Meilisearch Queue Error]:', queueErr);
    }
    return false;
  }
}

/**
 * Bulk-indexes a batch of listings in Meilisearch, queuing failed batches to Redis.
 */
export async function indexListingsBatch(docs: ListingSearchDoc[]): Promise<boolean> {
  if (!docs.length) return true;
  const enriched = docs.map((doc) => ({
    ...doc,
    searchText: doc.searchText || buildSearchText(doc),
  }));

  try {
    const index = meiliClient.index(LISTINGS_INDEX_NAME);
    for (let i = 0; i < enriched.length; i += 250) {
      await withTimeout(
        index.addDocuments(enriched.slice(i, i + 250), { primaryKey: 'id' }),
        3000,
        'Meilisearch bulk index'
      );
    }
    return true;
  } catch (error) {
    console.warn('[Meilisearch] Bulk indexing failed, queuing to Redis:', error);
    try {
      const redis = getRedisClient();
      if (redis) {
        if (redis.status === 'wait') await redis.connect().catch(() => {});
        const payloads = enriched.map((doc) => JSON.stringify(doc));
        if (payloads.length) await redis.rpush(MEILI_SYNC_QUEUE, ...payloads);
      }
    } catch (queueErr) {
      console.error('[Meilisearch Queue Error]:', queueErr);
    }
    return false;
  }
}

/**
 * Processes pending listings from Redis synchronization queue
 */
export async function processPendingMeiliSync(batchSize: number = 20): Promise<number> {
  const redis = getRedisClient();
  if (!redis) return 0;

  try {
    if (redis.status === 'wait') {
      await redis.connect().catch(() => {});
    }

    const healthy = await isMeiliSearchHealthy();
    if (!healthy) return 0;

    const items: ListingSearchDoc[] = [];
    for (let i = 0; i < batchSize; i++) {
      const raw = await redis.lpop(MEILI_SYNC_QUEUE);
      if (!raw) break;
      try {
        items.push(JSON.parse(raw));
      } catch {
        // Skip malformed
      }
    }

    if (items.length === 0) return 0;

    const index = meiliClient.index(LISTINGS_INDEX_NAME);
    await index.addDocuments(items, { primaryKey: 'id' });
    return items.length;
  } catch (err) {
    console.warn('[Meilisearch Sync Queue Processing Error]:', err);
    return 0;
  }
}

/**
 * Removes a listing from the Meilisearch index
 */
export async function removeListingFromIndex(id: string): Promise<void> {
  try {
    const index = meiliClient.index(LISTINGS_INDEX_NAME);
    await index.deleteDocument(id);
  } catch (error) {
    console.warn(`[Meilisearch] Failed to remove listing ${id}:`, error);
  }
}

