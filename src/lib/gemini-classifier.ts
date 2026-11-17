import { z } from 'zod';

export class BlockedError extends Error {
  blockReason: string;
  constructor(reason: string) {
    super(`Content generation blocked by Gemini safety filter: ${reason}`);
    this.name = 'BlockedError';
    this.blockReason = reason;
  }
}

export function isBlockedMessage(error: any): boolean {
  if (!error) return false;
  const msg = typeof error === 'string' ? error : error.message || '';
  return /prohibited\s*use|blockreason|safety|finishreason.*safety/i.test(msg);
}

export interface ImportRow {
  rowNumber: number;
  rawTitle: string;
  rawPrice: number;
  rawCurrency: 'UZS' | 'USD';
  rawOem?: string;
  rawCategory?: string;
}

export interface ClassifiedPart {
  rowNumber: number;
  title: string;
  normalizedTitle: string;
  oemNumber?: string | null;
  condition: 'NEW' | 'USED' | 'ORIGINAL' | 'ANALOG';
  carModelIds: string[];
  priceUzs: number;
  priceUsd: number;
  currency: 'UZS' | 'USD';
  category: string;
  status: 'READY' | 'NEEDS_REVIEW';
  reason?: string;
}

export const ClassifiedPartSchema = z.object({
  rowNumber: z.number(),
  title: z.string(),
  normalizedTitle: z.string(),
  oemNumber: z.string().nullable().optional(),
  condition: z.enum(['NEW', 'USED', 'ORIGINAL', 'ANALOG']).default('NEW'),
  carModelIds: z.array(z.string()).default([]),
  priceUzs: z.number(),
  priceUsd: z.number(),
  currency: z.enum(['UZS', 'USD']).default('UZS'),
  category: z.string().default('Umumiy'),
});

export const ClassifiedBatchResponseSchema = z.array(ClassifiedPartSchema);

export function buildPrompt(
  rows: ImportRow[],
  modelsCatalog: { id: string; name: string }[],
  rate: number
): string {
  return `Bu avtomobil ehtiyot qismlari katalogi, barcha so‘zlar texnik ma’noda ishlatilgan.
You are an expert auto-parts cataloging AI for Uzbekistan.
Catalog of Car Models (ID and Name): ${JSON.stringify(modelsCatalog)}
Exchange rate USD to UZS: ${rate}

Normalize this array of auto parts into structured JSON array. Return ONLY raw JSON array.
Rows: ${JSON.stringify(rows)}

Schema per item:
{
  "rowNumber": number,
  "title": string,
  "normalizedTitle": string,
  "oemNumber": string or null,
  "condition": "NEW" | "USED" | "ORIGINAL" | "ANALOG",
  "carModelIds": string[],
  "priceUzs": number,
  "priceUsd": number,
  "currency": "UZS" | "USD",
  "category": string
}`;
}

/**
 * Classifies batch with recursive binary splitting on Gemini PROHIBITED_CONTENT / blockReason.
 * If reduced to 1 row and still blocked, marks the row as NEEDS_REVIEW (reason: 'ai_blocked')
 * and continues without stopping the import pipeline.
 */
export async function classifyBatchWithSafetySplit(
  rows: ImportRow[],
  model: any,
  modelsCatalog: { id: string; name: string; slug?: string }[],
  rate: number,
  fallbackNormalizer: (row: ImportRow) => ClassifiedPart
): Promise<ClassifiedPart[]> {
  if (rows.length === 0) return [];

  try {
    const prompt = buildPrompt(
      rows,
      modelsCatalog.map((m) => ({ id: m.id, name: m.name })),
      rate
    );

    const res = await model.generateContent(prompt);

    // 1. Check promptFeedback for safety block
    const block = res?.response?.promptFeedback?.blockReason;
    if (block) {
      throw new BlockedError(block);
    }

    const responseText = typeof res?.response?.text === 'function' ? res.response.text() : res?.response?.text || '';
    const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    const validated = ClassifiedBatchResponseSchema.parse(parsed);

    return validated.map((item) => {
      const hasCarModel = Array.isArray(item.carModelIds) && item.carModelIds.length > 0;
      return {
        ...item,
        status: hasCarModel ? ('READY' as const) : ('NEEDS_REVIEW' as const),
        reason: hasCarModel ? undefined : 'unrecognized_car_model',
      };
    });
  } catch (e: any) {
    if (e instanceof BlockedError || isBlockedMessage(e)) {
      if (rows.length === 1) {
        const normalized = fallbackNormalizer(rows[0]);
        return [
          {
            ...normalized,
            status: 'NEEDS_REVIEW' as const,
            reason: 'ai_blocked',
          },
        ];
      }

      // Split in half recursively
      const mid = Math.ceil(rows.length / 2);
      const firstBatch = await classifyBatchWithSafetySplit(
        rows.slice(0, mid),
        model,
        modelsCatalog,
        rate,
        fallbackNormalizer
      );
      const secondBatch = await classifyBatchWithSafetySplit(
        rows.slice(mid),
        model,
        modelsCatalog,
        rate,
        fallbackNormalizer
      );

      return [...firstBatch, ...secondBatch];
    }

    // Generic parse or network error -> use fallback normalizer
    console.warn('Batch AI classification error, falling back to rule-based normalizer:', e.message);
    return rows.map((r) => fallbackNormalizer(r));
  }
}
