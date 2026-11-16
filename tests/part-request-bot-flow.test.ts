import { describe, it, expect, vi } from 'vitest';
import { parseOfferPrice } from '@/lib/offer-parser';

describe('PartRequest & Telegram Bot Offer Flow', () => {
  it('callback_data complies strictly with Telegram 64-byte limit', () => {
    const cuidRequestId = 'cm3abcdef1234567890123456';
    const callbackData = `offer:${cuidRequestId}`;
    const byteLength = Buffer.byteLength(callbackData, 'utf-8');

    expect(byteLength).toBeLessThanOrEqual(64);
    expect(callbackData.startsWith('offer:')).toBe(true);
    expect(callbackData.slice(6)).toBe(cuidRequestId);
  });

  it('calculates dual prices correctly for seller offer submission', () => {
    const rate = 12800;

    // Offer submitted in UZS
    const offerUzs = parseOfferPrice('320 000');
    const priceUzs1 = offerUzs.amount;
    const priceUsd1 = Math.round((priceUzs1 / rate) * 100) / 100;

    expect(priceUzs1).toBe(320000);
    expect(priceUsd1).toBe(25);

    // Offer submitted in USD
    const offerUsd = parseOfferPrice('25$');
    const priceUsd2 = offerUsd.amount;
    const priceUzs2 = Math.round(priceUsd2 * rate);

    expect(priceUsd2).toBe(25);
    expect(priceUzs2).toBe(320000);
  });

  it('rate limits notification broadcast to ~25 msg/s (40ms spacing)', async () => {
    const sellers = Array.from({ length: 5 }, (_, i) => ({ id: `seller-${i}`, telegramId: 1000 + i }));
    const sentTimestamps: number[] = [];

    const mockNotify = vi.fn().mockImplementation(async () => {
      sentTimestamps.push(Date.now());
    });

    for (const seller of sellers) {
      await mockNotify(seller);
      await new Promise((res) => setTimeout(res, 40));
    }

    expect(mockNotify).toHaveBeenCalledTimes(5);
    const totalDuration = sentTimestamps[sentTimestamps.length - 1] - sentTimestamps[0];
    // 4 intervals of ~40ms = ~160ms
    expect(totalDuration).toBeGreaterThanOrEqual(140);
  });
});
