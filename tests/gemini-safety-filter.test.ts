import { describe, it, expect, vi } from 'vitest';
import {
  classifyBatchWithSafetySplit,
  BlockedError,
  ImportRow,
  ClassifiedPart,
} from '@/lib/gemini-classifier';

describe('Gemini Safety Filter Recursive Binary Split & NEEDS_REVIEW', () => {
  const modelsCatalog = [
    { id: 'cobalt', name: 'Cobalt' },
    { id: 'lacetti', name: 'Lacetti' },
  ];
  const rate = 12800;

  const fallbackNormalizer = (row: ImportRow): ClassifiedPart => ({
    rowNumber: row.rowNumber,
    title: row.rawTitle,
    normalizedTitle: row.rawTitle.toLowerCase(),
    oemNumber: row.rawOem || null,
    condition: 'NEW',
    carModelIds: ['cobalt'],
    priceUzs: row.rawPrice,
    priceUsd: Math.round(row.rawPrice / rate),
    currency: row.rawCurrency,
    category: row.rawCategory || 'Umumiy',
    status: 'READY',
  });

  it('successfully classifies when model responds with valid JSON', async () => {
    const rows: ImportRow[] = [
      {
        rowNumber: 2,
        rawTitle: 'Cobalt Oldi Fara',
        rawPrice: 450000,
        rawCurrency: 'UZS',
      },
    ];

    const mockModel = {
      generateContent: vi.fn().mockResolvedValue({
        response: {
          text: () =>
            JSON.stringify([
              {
                rowNumber: 2,
                title: 'Cobalt Oldi Fara',
                normalizedTitle: 'cobalt oldi fara / фара передняя',
                oemNumber: '95123456',
                condition: 'NEW',
                carModelIds: ['cobalt'],
                priceUzs: 450000,
                priceUsd: 35.15,
                currency: 'UZS',
                category: 'Optika',
              },
            ]),
        },
      }),
    };

    const results = await classifyBatchWithSafetySplit(
      rows,
      mockModel,
      modelsCatalog,
      rate,
      fallbackNormalizer
    );

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe('READY');
    expect(results[0].category).toBe('Optika');
  });

  it('(1) splits batch when first call is blocked, then recursed sub-batches succeed', async () => {
    const rows: ImportRow[] = [
      { rowNumber: 2, rawTitle: 'Cobalt Amortizator', rawPrice: 300000, rawCurrency: 'UZS' },
      { rowNumber: 3, rawTitle: 'Lacetti Radiator', rawPrice: 500000, rawCurrency: 'UZS' },
    ];

    let callCount = 0;
    const mockModel = {
      generateContent: vi.fn().mockImplementation(async (prompt: string) => {
        callCount++;
        // First batch call with 2 rows is blocked by safety filter
        if (callCount === 1) {
          throw new BlockedError('PROHIBITED_CONTENT');
        }

        // Sub-calls for single rows succeed
        if (prompt.includes('Cobalt Amortizator')) {
          return {
            response: {
              text: () =>
                JSON.stringify([
                  {
                    rowNumber: 2,
                    title: 'Cobalt Amortizator',
                    normalizedTitle: 'cobalt amortizator',
                    oemNumber: null,
                    condition: 'NEW',
                    carModelIds: ['cobalt'],
                    priceUzs: 300000,
                    priceUsd: 23.4,
                    currency: 'UZS',
                    category: 'Xodovoy',
                  },
                ]),
            },
          };
        }

        return {
          response: {
            text: () =>
              JSON.stringify([
                {
                  rowNumber: 3,
                  title: 'Lacetti Radiator',
                  normalizedTitle: 'lacetti radiator',
                  oemNumber: null,
                  condition: 'NEW',
                  carModelIds: ['lacetti'],
                  priceUzs: 500000,
                  priceUsd: 39,
                  currency: 'UZS',
                  category: 'Sovutish',
                },
              ]),
          },
        };
      }),
    };

    const results = await classifyBatchWithSafetySplit(
      rows,
      mockModel,
      modelsCatalog,
      rate,
      fallbackNormalizer
    );

    expect(results).toHaveLength(2);
    expect(results[0].rowNumber).toBe(2);
    expect(results[0].status).toBe('READY');
    expect(results[1].rowNumber).toBe(3);
    expect(results[1].status).toBe('READY');
    expect(callCount).toBe(3); // 1 initial blocked call + 2 split successful calls
  });

  it('(2) marks a persistently blocked single row as NEEDS_REVIEW (ai_blocked)', async () => {
    const rows: ImportRow[] = [
      {
        rowNumber: 5,
        rawTitle: 'Tranka pistolet kalibri', // harmless automotive part trigger
        rawPrice: 80000,
        rawCurrency: 'UZS',
      },
    ];

    const mockModel = {
      generateContent: vi.fn().mockRejectedValue(new Error('User prompt contains Prohibited Use')),
    };

    const results = await classifyBatchWithSafetySplit(
      rows,
      mockModel,
      modelsCatalog,
      rate,
      fallbackNormalizer
    );

    expect(results).toHaveLength(1);
    expect(results[0].rowNumber).toBe(5);
    expect(results[0].status).toBe('NEEDS_REVIEW');
    expect(results[0].reason).toBe('ai_blocked');
    // Import pipeline does NOT crash
  });
});
