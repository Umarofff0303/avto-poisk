import { describe, it, expect } from 'vitest';
import {
  buildBulkRequestQueryFromParts,
  buildPartsListExportText,
  buildPartsListSharePath,
  calculatePartsListTotals,
  parseSharedPartIds,
} from '@/lib/parts-list-share';

describe('Avto Ro‘yxat (Parts List) Share, Totals & Bulk Export', () => {
  it('sanitizes, deduplicates, and encodes shared listing IDs', () => {
    const ids = parseSharedPartIds('clp123456, bad!, clp789012, clp123456');
    expect(ids).toEqual(['clp123456', 'clp789012']);
    expect(buildPartsListSharePath(ids)).toBe('/parts-list?ids=clp123456%2Cclp789012');
    expect(buildPartsListSharePath([])).toBe('/parts-list');
  });

  it('computes totals cleanly while tracking negotiable items', () => {
    const totals = calculatePartsListTotals([
      { priceUzs: 450000, priceUsd: 35 },
      { priceUzs: 250000, priceUsd: 20 },
      { priceUzs: 0, priceUsd: 0 },
    ]);

    expect(totals.totalUzs).toBe(700000);
    expect(totals.totalUsd).toBe(55);
    expect(totals.pricedUzsCount).toBe(2);
    expect(totals.negotiableUzsCount).toBe(1);
  });

  it('builds formatted export text and concise bulk request query', () => {
    const items = [
      { id: 'part_1111', title: 'Cobalt old bamper', oemNumber: '95188218', priceUzs: 450000, priceUsd: 35 },
      { id: 'part_2222', title: 'Gentra fara', oemNumber: null, priceUzs: 0, priceUsd: 0 },
    ];

    const exportText = buildPartsListExportText(items, 'UZS', 'https://avtopoisk.uz/parts-list?ids=part_1111,part_2222');
    expect(exportText).toContain('1. Cobalt old bamper [450 000 so\'m] · OEM: 95188218');
    expect(exportText).toContain('2. Gentra fara [Kelishiladi]');
    expect(exportText).toContain('Jami: 450 000 so\'m (+1 ta kelishiladi)');
    expect(exportText).toContain('Havola: https://avtopoisk.uz/parts-list?ids=part_1111,part_2222');

    expect(buildBulkRequestQueryFromParts(items)).toBe('Cobalt old bamper, Gentra fara');
  });
});
