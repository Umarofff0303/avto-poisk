import { describe, it, expect } from 'vitest';
import { parseOfferPrice } from '@/lib/offer-parser';

describe('parseOfferPrice Telegram text price parser', () => {
  it('correctly parses plain UZS numbers', () => {
    expect(parseOfferPrice('250000')).toEqual({ amount: 250000, currency: 'UZS' });
    expect(parseOfferPrice('250 000')).toEqual({ amount: 250000, currency: 'UZS' });
    expect(parseOfferPrice('1 500 000')).toEqual({ amount: 1500000, currency: 'UZS' });
  });

  it('correctly parses UZS with currency suffixes', () => {
    expect(parseOfferPrice("250000 so'm")).toEqual({ amount: 250000, currency: 'UZS' });
    expect(parseOfferPrice("250 000 som")).toEqual({ amount: 250000, currency: 'UZS' });
    expect(parseOfferPrice("50000 uzs")).toEqual({ amount: 50000, currency: 'UZS' });
  });

  it('correctly parses USD prices', () => {
    expect(parseOfferPrice('20$')).toEqual({ amount: 20, currency: 'USD' });
    expect(parseOfferPrice('$20')).toEqual({ amount: 20, currency: 'USD' });
    expect(parseOfferPrice('20 usd')).toEqual({ amount: 20, currency: 'USD' });
    expect(parseOfferPrice('25.50$')).toEqual({ amount: 25.5, currency: 'USD' });
    expect(parseOfferPrice('25,50 usd')).toEqual({ amount: 25.5, currency: 'USD' });
    expect(parseOfferPrice('100 dollar')).toEqual({ amount: 100, currency: 'USD' });
  });

  it('correctly extracts price and comment from single input', () => {
    expect(parseOfferPrice("250000 so'm, original yangi koreya 6 oy kafolat")).toEqual({
      amount: 250000,
      currency: 'UZS',
      comment: 'original yangi koreya 6 oy kafolat',
    });
    expect(parseOfferPrice('20$ - Yangi qutida')).toEqual({
      amount: 20,
      currency: 'USD',
      comment: 'Yangi qutida',
    });
  });

  it('rejects invalid inputs with descriptive error', () => {
    expect(() => parseOfferPrice('')).toThrowError(/kiritilmadi/);
    expect(() => parseOfferPrice('   ')).toThrowError(/kiritilmadi/);
    expect(() => parseOfferPrice('salom')).toThrowError(/Noto‘g‘ri narx formati/);
    expect(() => parseOfferPrice('0')).toThrowError(/Noto‘g‘ri narx formati/);
    expect(() => parseOfferPrice('-50000')).toThrowError(/Noto‘g‘ri narx formati/);
  });
});
