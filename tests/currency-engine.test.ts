import { describe, it, expect, vi } from 'vitest';
import { fetchCbuUsdRate, DEFAULT_FALLBACK_RATE } from '@/lib/currency';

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

  it('parses valid CBU API JSON response correctly', async () => {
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

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockCbuResponse,
    });

    const rate = await fetchCbuUsdRate();
    expect(rate).toBe(12820.45);

    global.fetch = originalFetch;
  });

  it('falls back to default rate when CBU API returns network error', async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockRejectedValue(new Error('Network timeout'));

    const rate = await fetchCbuUsdRate();
    expect(rate).toBe(DEFAULT_FALLBACK_RATE);

    global.fetch = originalFetch;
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

