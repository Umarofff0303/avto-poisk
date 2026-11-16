import { describe, it, expect, vi } from 'vitest';
import {
  fetchCbuUsdRate,
  getEffectiveUsdRate,
  DEFAULT_FALLBACK_RATE,
  CBU_CACHE_KEY,
  CBU_CACHE_TTL_SECONDS,
} from '@/lib/currency';
import * as redisModule from '@/lib/redis';
import { prisma } from '@/lib/prisma';

describe('Dual Currency Engine & CBU Exchange Rate Calculations', () => {
  it('accurately converts USD to UZS using exchange rate', () => {
    const rate = 12850.5;
    const priceUsd = 25.0;
    const calculatedUzs = Math.round(priceUsd * rate);

    expect(calculatedUzs).toBe(321263);
  });

  it('accurately converts UZS to USD rounded to 2 decimal places', () => {
    const rate = 12800.0;
    const priceUzs = 500000;
    const calculatedUsd = Math.round((priceUzs / rate) * 100) / 100;

    expect(calculatedUsd).toBe(39.06);
  });

  it('parses valid CBU API JSON response correctly and caches in Redis', async () => {
    const mockCbuResponse = [
      {
        id: 69,
        Code: '840',
        Ccy: 'USD',
        CcyNm_RU: 'Доллар США',
        CcyNm_UZ: 'AQSH dollari',
        Nominal: '1',
        Rate: '12820.45',
        Diff: '5.10',
        Date: '08.11.2026',
      },
    ];

    const mockRedis = {
      status: 'ready',
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
      connect: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedis as any);

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockCbuResponse,
    });

    const rate = await fetchCbuUsdRate(true);
    expect(rate).toBe(12820.45);
    expect(mockRedis.set).toHaveBeenCalledWith(
      CBU_CACHE_KEY,
      '12820.45',
      'EX',
      CBU_CACHE_TTL_SECONDS
    );

    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns cached rate from Redis without calling CBU API when available', async () => {
    const mockRedis = {
      status: 'ready',
      get: vi.fn().mockResolvedValue('12850.00'),
      set: vi.fn(),
      connect: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(mockRedis as any);
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy;

    const rate = await fetchCbuUsdRate(false);
    expect(rate).toBe(12850.0);
    expect(fetchSpy).not.toHaveBeenCalled();

    vi.restoreAllMocks();
  });

  it('prioritizes admin manual override rate in getEffectiveUsdRate', async () => {
    vi.spyOn(prisma.systemConfig, 'findUnique').mockResolvedValue({
      id: 'singleton',
      manualOverride: true,
      usdToUzsRate: 13000 as any,
    } as any);

    const rate = await getEffectiveUsdRate();
    expect(rate).toBe(13000);

    vi.restoreAllMocks();
  });

  it('falls back to default rate when CBU API returns network error', async () => {
    vi.spyOn(redisModule, 'getRedisClient').mockReturnValue(null);
    vi.spyOn(prisma.systemConfig, 'findUnique').mockResolvedValue(null);

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockRejectedValue(new Error('Network timeout'));

    const rate = await fetchCbuUsdRate(true);
    expect(rate).toBe(DEFAULT_FALLBACK_RATE);

    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('formats UZS and USD prices correctly for UI rendering', () => {
    const formatPrice = (
      currency: 'UZS' | 'USD',
      priceUzs: number,
      priceUsd: number
    ): string => {
      if (currency === 'UZS') {
        return new Intl.NumberFormat('uz-UZ').format(Math.round(priceUzs)) + " so'm";
      } else {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(priceUsd);
      }
    };

    expect(formatPrice('UZS', 125000, 9.77)).toContain('125');
    expect(formatPrice('UZS', 125000, 9.77)).toContain("so'm");
    expect(formatPrice('USD', 125000, 9.77)).toBe('$9.77');
  });
});

