import { describe, it, expect } from 'vitest';
import {
  formatSpaceGroupedNumber,
  formatUsdPrice,
  formatUzsPrice,
  isNegotiablePrice,
} from '@/lib/format-price';

describe('Price Formatting & Negotiable State (Uzbekistan market)', () => {
  it('formats UZS prices with spaces instead of commas', () => {
    expect(formatSpaceGroupedNumber(1250000)).toBe('1 250 000');
    expect(formatUzsPrice(1250000)).toBe("1 250 000 so'm");
    expect(formatUzsPrice('435200')).toBe("435 200 so'm");
  });

  it('formats USD prices cleanly with currency symbol', () => {
    expect(formatUsdPrice(107)).toBe('$107.00');
    expect(formatUsdPrice('9.77')).toBe('$9.77');
  });

  it('returns Kelishiladi when price is missing, empty, or non-positive', () => {
    expect(formatUzsPrice(0)).toBe('Kelishiladi');
    expect(formatUzsPrice(null)).toBe('Kelishiladi');
    expect(formatUzsPrice('')).toBe('Kelishiladi');
    expect(formatUsdPrice(0)).toBe('Kelishiladi');
    expect(formatUsdPrice(undefined)).toBe('Kelishiladi');

    expect(isNegotiablePrice(0, 0, 'UZS')).toBe(true);
    expect(isNegotiablePrice(null, null)).toBe(true);
    expect(isNegotiablePrice(1250000, 98, 'UZS')).toBe(false);
  });
});
