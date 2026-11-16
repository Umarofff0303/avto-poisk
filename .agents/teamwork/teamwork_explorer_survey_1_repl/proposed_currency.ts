import { prisma } from '@/lib/prisma';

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

/**
 * Fetches current official USD/UZS exchange rate from Central Bank of Uzbekistan.
 * Returns parsed numeric rate or fallback rate on network/parse failure.
 */
export async function fetchCbuUsdRate(): Promise<number> {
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

    return Math.round(rate * 100) / 100;
  } catch (error) {
    console.warn('Failed to fetch live rate from CBU API, falling back to database rate:', error);
    // Fetch from system config in DB if available
    try {
      const config = await prisma.systemConfig.findUnique({
        where: { id: 'singleton' },
      });
      if (config?.usdToUzsRate) {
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

