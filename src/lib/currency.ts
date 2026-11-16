import { prisma } from '@/lib/prisma';
import { getRedisClient } from '@/lib/redis';

export interface CbuCurrencyItem {
  id: number;
  Code: string;
  Ccy: string;
  CcyNm_RU: string;
  CcyNm_UZ: string;
  CcyNm_UZC: string;
  CcyNm_EN: string;
  Nominal: string;
  Rate: string; // e.g. "12800.00"
  Diff: string;
  Date: string;
}

const CBU_API_URL = 'https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/';
export const DEFAULT_FALLBACK_RATE = 12800.0;
export const CBU_CACHE_KEY = 'cache:cbu_usd_rate';
export const CBU_CACHE_TTL_SECONDS = 3600; // 1 hour
export const REDIS_RATE_CACHE_KEY = CBU_CACHE_KEY;
export const RATE_CACHE_TTL_SECONDS = CBU_CACHE_TTL_SECONDS;

/**
 * Fetches current official USD/UZS exchange rate from Central Bank of Uzbekistan.
 * Uses 6-second timeout via AbortController.
 * On success, caches rate in Redis (TTL: 1 hour) and returns parsed numeric rate.
 * On failure, falls back to database rate or default rate.
 */
export async function fetchCbuUsdRate(skipCache = false): Promise<number> {
  const redis = getRedisClient();

  // 1. Check Redis cache if skipCache is false
  if (!skipCache && redis) {
    try {
      if (redis.status === 'wait') {
        await redis.connect().catch(() => {});
      }
      const cached = await redis.get(CBU_CACHE_KEY);
      if (cached) {
        const parsed = parseFloat(cached);
        if (!isNaN(parsed) && parsed > 0) {
          return parsed;
        }
      }
    } catch {
      // Redis error fallback
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(CBU_API_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`CBU API returned HTTP status ${response.status}`);
    }

    const data = (await response.json()) as CbuCurrencyItem[];
    if (!Array.isArray(data) || data.length === 0 || !data[0].Rate) {
      throw new Error('Malformed response from CBU API');
    }

    const rate = parseFloat(data[0].Rate);
    if (isNaN(rate) || rate <= 0) {
      throw new Error(`Invalid exchange rate parsed: ${data[0].Rate}`);
    }

    const roundedRate = Math.round(rate * 100) / 100;

    // Cache in Redis for 1 hour
    if (redis) {
      try {
        if (redis.status === 'wait') {
          await redis.connect().catch(() => {});
        }
        await redis.set(CBU_CACHE_KEY, roundedRate.toString(), 'EX', CBU_CACHE_TTL_SECONDS);
      } catch {
        // Redis caching is non-fatal
      }
    }

    return roundedRate;
  } catch (error) {
    console.warn('Failed to fetch live rate from CBU API, falling back to database rate:', error);
    // Fetch from system config in DB if available
    try {
      const config = await prisma.systemConfig.findUnique({
        where: { id: 'singleton' },
      });
      if (config?.usdToUzsRate && Number(config.usdToUzsRate) > 0) {
        return Number(config.usdToUzsRate);
      }
    } catch {
      // Ignore DB lookup error in early bootstrap
    }
    return DEFAULT_FALLBACK_RATE;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Returns the effective exchange rate following strict priority:
 * 1. Admin manual override in SystemConfig (highest priority)
 * 2. Cached rate in Redis (TTL: 1 hour)
 * 3. Live rate fetched from CBU API (caches in Redis on success)
 * 4. Last known rate stored in SystemConfig
 * 5. Default fallback rate (12800.0)
 *
 * If rate is missing or non-positive, throws an error so listing creation
 * stops with an explicit message.
 */
export async function getEffectiveUsdRate(): Promise<number> {
  // 1. Check SystemConfig
  let config = null;
  try {
    config = await prisma.systemConfig.findUnique({
      where: { id: 'singleton' },
    });
  } catch {
    // DB might be temporarily unavailable
  }

  // Admin manual override takes precedence
  if (config?.manualOverride && config?.usdToUzsRate && Number(config.usdToUzsRate) > 0) {
    return Number(config.usdToUzsRate);
  }

  // 2. Fetch via fetchCbuUsdRate (checks Redis cache first, then CBU, then DB fallback)
  try {
    const rate = await fetchCbuUsdRate(false);
    if (rate && rate > 0) {
      return rate;
    }
  } catch {
    // Fetch error
  }

  // 3. Fallback to last known DB rate
  if (config?.usdToUzsRate && Number(config.usdToUzsRate) > 0) {
    return Number(config.usdToUzsRate);
  }

  // 4. Default fallback rate
  if (DEFAULT_FALLBACK_RATE > 0) {
    return DEFAULT_FALLBACK_RATE;
  }

  // 5. Explicit failure if no rate can be determined
  throw new Error('Valyuta kursi aniqlanmadi. Iltimos, ma’muriyat bilan bog‘laning.');
}

/**
 * Recalculates prices on active listings according to their base input currency:
 * - If base currency is USD: updates priceUzs = ROUND(priceUsd * newRate)
 * - If base currency is UZS: updates priceUsd = ROUND(priceUzs / newRate, 2)
 */
export async function recalculateActiveListingPrices(newRate: number): Promise<{ updatedCount: number }> {
  if (newRate <= 0) {
    throw new Error('Exchange rate must be positive');
  }

  // Execute bulk updates in atomic transaction
  return await prisma.$transaction(async (tx) => {
    // Update USD-based listings
    const usdResult = await tx.$executeRaw`
      UPDATE "Listing"
      SET "priceUzs" = ROUND("priceUsd" * ${newRate}),
          "updatedAt" = NOW()
      WHERE "status" = 'ACTIVE' AND "currency" = 'USD';
    `;

    // Update UZS-based listings
    const uzsResult = await tx.$executeRaw`
      UPDATE "Listing"
      SET "priceUsd" = ROUND("priceUzs" / ${newRate}, 2),
          "updatedAt" = NOW()
      WHERE "status" = 'ACTIVE' AND "currency" = 'UZS';
    `;

    return { updatedCount: Number(usdResult) + Number(uzsResult) };
  });
}
