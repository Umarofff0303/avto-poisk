import { MeiliSearch } from 'meilisearch';
import { buildSearchText } from '@/lib/transliteration';
import { getRedisClient } from '@/lib/redis';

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
 * 25-Cluster Comprehensive Auto-Parts Synonym Dictionary
 * Maps Uzbek Latin, Uzbek Cyrillic, Russian, and English automotive terms.
 */
export const AUTO_PARTS_SYNONYMS: Record<string, string[]> = {
  // 1. Tormoz kolodkalari / Brake pads
  kolodka: ['kalodka', 'nakladka', 'колодки', 'колодка', 'тормозные колодки', 'tormoz kolodkasi', 'brake pads'],
  kalodka: ['kolodka', 'nakladka', 'колодки', 'колодка', 'тормозные колодки', 'brake pads'],
  колодки: ['kolodka', 'kalodka', 'nakladka', 'колодка', 'тормозные колодки', 'brake pads'],
  nakladka: ['kolodka', 'kalodka', 'колодки', 'накладка', 'brake pads'],

  // 2. Fara / Faralar / Headlights
  fara: ['faralar', 'optika', 'chiroq', 'фара', 'фары', 'оптика', 'headlight', 'headlamp'],
  фара: ['fara', 'faralar', 'optika', 'chiroq', 'фары', 'оптика', 'headlight'],
  optika: ['fara', 'faralar', 'оптика', 'фары', 'headlight'],

  // 3. Amortizator / Stoyka / Shock absorbers
  amortizator: ['stoyka', 'stoika', 'амортизатор', 'стойка', 'стойки', 'shock absorber', 'strut'],
  stoyka: ['amortizator', 'амортизатор', 'стойка', 'стойки', 'strut'],
  амортизатор: ['amortizator', 'stoyka', 'стойка', 'стойки', 'shock absorber'],
  стойка: ['amortizator', 'stoyka', 'амортизатор', 'стойки', 'strut'],

  // 4. Kapot / Hood
  kapot: ['капот', 'kapotlar', 'hood', 'bonnet'],
  капот: ['kapot', 'kapotlar', 'hood', 'bonnet'],

  // 5. Bamper / Bufer / Bumper
  bamper: ['bufer', 'bumper', 'бампер', 'буфер'],
  бампер: ['bamper', 'bufer', 'буфер', 'bumper'],
  bufer: ['bamper', 'бампер', 'буфер', 'bumper'],

  // 6. Svecha / Sham / Spark plugs
  svecha: ['sham', 'svechalar', 'свечи', 'свеча', 'свеча зажигания', 'uchqun sham', 'spark plug'],
  sham: ['svecha', 'svechalar', 'свечи', 'свеча', 'spark plug'],
  свечи: ['svecha', 'sham', 'svechalar', 'свеча', 'spark plug'],

  // 7. Filtrlar / Filters (Moy, Havo, Salon, Yoqilg'i)
  filtr: ['filter', 'фильтр', 'фильтры', 'moy filtri', 'havo filtri', 'salon filtri', 'oil filter', 'air filter'],
  фильтр: ['filtr', 'filter', 'фильтры', 'oil filter', 'air filter'],

  // 8. Generator / Dinamo / Alternator
  generator: ['dinamo', 'генератор', 'динамо', 'alternator'],
  генератор: ['generator', 'dinamo', 'динамо', 'alternator'],
  dinamo: ['generator', 'генератор', 'динамо', 'alternator'],

  // 9. Radiator / Cooler
  radiator: ['радиатор', 'radiyator', 'sovutgich', 'radiator', 'cooler'],
  радиатор: ['radiator', 'radiyator', 'sovutgich', 'radiator'],

  // 10. Starter
  starter: ['стартер', 'starter', 'starter motor'],
  стартер: ['starter', 'starter motor'],

  // 11. Shrus / Granata / CV Joint
  granata: ['shrus', 'граната', 'шрус', 'гранаты', 'cv joint'],
  shrus: ['granata', 'шрус', 'граната', 'гранаты', 'cv joint'],
  шрус: ['shrus', 'granata', 'граната', 'cv joint'],
  граната: ['granata', 'shrus', 'шрус', 'cv joint'],

  // 12. Tormoz diski / Brake disc
  'tormoz diski': ['tormoznoy disk', 'диск тормозной', 'тормозные диски', 'brake disc', 'rotor'],
  диск: ['tormoz diski', 'диски', 'gildirak diski', 'wheel rim', 'brake disc'],

  // 13. Stupitsa / Podshipnik / Bearing
  podshipnik: ['stupitsa', 'подшипник', 'ступица', 'bearing', 'hub'],
  stupitsa: ['podshipnik', 'ступица', 'подшипник', 'wheel hub'],
  подшипник: ['podshipnik', 'stupitsa', 'ступица', 'bearing'],

  // 14. Remen / Kamar / Timing belt
  remen: ['kamar', 'ремень', 'ремень грм', 'grm remen', 'timing belt', 'belt'],
  ремень: ['remen', 'kamar', 'ремень грм', 'timing belt'],
  grm: ['ремень грм', 'grm remen', 'timing belt', 'грм'],

  // 15. Pompa / Suv nasosi / Water pump
  pompa: ['suv nasosi', 'помпа', 'водяной насос', 'water pump'],
  помпа: ['pompa', 'suv nasosi', 'водяной насос', 'water pump'],

  // 16. Glushitel / Truba / Exhaust
  glushitel: ['truba', 'глушитель', 'выхлопная труба', 'exhaust', 'muffler'],
  глушитель: ['glushitel', 'truba', 'выхлопная труба', 'exhaust'],

  // 17. Akkumulyator / Battery
  akkumulyator: ['akumlyator', 'akb', 'аккумулятор', 'акб', 'battery'],
  аккумулятор: ['akkumulyator', 'akumlyator', 'акб', 'battery'],

  // 18. Motor moyi / Engine oil
  moy: ['motor moyi', 'масло', 'моторное масло', 'engine oil'],
  масло: ['moy', 'motor moyi', 'моторное масло', 'engine oil'],

  // 19. Datchik / Sensor
  datchik: ['sensor', 'датчик', 'сенсор', 'sensor'],
  датчик: ['datchik', 'sensor', 'сенсор', 'sensor'],

  // 20. Ruchnoy / Qol tormozi / Handbrake
  ruchnoy: ['qol tormozi', 'ручник', 'стояночный тормоз', 'handbrake'],
  ручник: ['ruchnoy', 'qol tormozi', 'стояночный тормоз', 'handbrake'],

  // 21. Eshik / Dver / Door
  eshik: ['dver', 'дверь', 'двери', 'door'],
  дверь: ['eshik', 'dver', 'двери', 'door'],

  // 22. Krilo / Qanot / Fender
  krilo: ['qanot', 'крыло', 'крылья', 'fender', 'wing'],
  крыло: ['krilo', 'qanot', 'крылья', 'fender'],

  // 23. Rul / Rul chambaragi / Steering wheel
  rul: ['руль', 'рулевое колесо', 'steering wheel', 'rul kalonkasi'],
  руль: ['rul', 'рулевое колесо', 'steering wheel'],

  // 24. Richag / Tyaga / Control arm
  richag: ['tyaga', 'рычаг', 'тяга', 'рычаги', 'control arm', 'wishbone'],
  рычаг: ['richag', 'tyaga', 'тяга', 'control arm'],

  // 25. Akkumulyator klemma / Simlar / Wiring
  sim: ['provod', 'проводка', 'провод', 'wiring', 'cable'],
  проводка: ['sim', 'provod', 'провод', 'wiring'],
};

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
 * Checks Meilisearch health status
 */
export async function isMeiliSearchHealthy(): Promise<boolean> {
  try {
    const health = await meiliClient.isHealthy();
    return health;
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
    await index.addDocuments([enrichedDoc], { primaryKey: 'id' });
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

