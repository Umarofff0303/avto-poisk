import { describe, it, expect } from 'vitest';

describe('Smart CSV/Excel Import & Pre-Filter Gatekeeper', () => {
  interface RawRow {
    [key: string]: any;
  }

  interface ValidatedRow {
    rowNumber: number;
    title: string;
    price: number;
    currency: 'UZS' | 'USD';
    oem?: string;
  }

  function preFilterCsvRows(rawData: RawRow[]): {
    validRows: ValidatedRow[];
    skippedRows: { row: number; reason: string }[];
  } {
    const validRows: ValidatedRow[] = [];
    const skippedRows: { row: number; reason: string }[] = [];

    rawData.forEach((row, idx) => {
      const rowNum = idx + 2;

      // Match Part Name column
      const titleKey = Object.keys(row).find((k) =>
        /^(part\s*name|qism|nomi|title|название|деталь)/i.test(k.trim())
      );
      const title = titleKey ? String(row[titleKey]).trim() : '';

      // Match Price column
      const priceKey = Object.keys(row).find((k) =>
        /^(price|narx|narxi|цена|cost|summa)/i.test(k.trim())
      );
      const rawPrice = priceKey ? String(row[priceKey]).trim().replace(/,/g, '.') : '';
      const price = parseFloat(rawPrice);

      const oemKey = Object.keys(row).find((k) => /^(oem|kod|артикул)/i.test(k.trim()));
      const oem = oemKey ? String(row[oemKey]).trim() : undefined;

      const currKey = Object.keys(row).find((k) => /^(currency|valyuta|валюта)/i.test(k.trim()));
      const rawCurr = currKey ? String(row[currKey]).toUpperCase().trim() : '';
      const currency: 'UZS' | 'USD' = rawCurr.includes('USD') || rawCurr.includes('$') ? 'USD' : 'UZS';

      if (!title) {
        skippedRows.push({ row: rowNum, reason: 'Missing Part Name' });
        return;
      }

      if (isNaN(price) || price <= 0) {
        skippedRows.push({ row: rowNum, reason: 'Missing or Invalid Price' });
        return;
      }

      validRows.push({
        rowNumber: rowNum,
        title,
        price,
        currency,
        oem,
      });
    });

    return { validRows, skippedRows };
  }

  it('filters out rows missing Part Name BEFORE batching', () => {
    const rawData = [
      { 'Part Name': 'Cobalt Fara original GM', Price: '450000', Currency: 'UZS' },
      { 'Part Name': '', Price: '120000', Currency: 'UZS' }, // Missing title
      { 'Part Name': '   ', Price: '300000', Currency: 'UZS' }, // Whitespace only
      { 'Part Name': 'Gentra Old Bamper', Price: '350000', Currency: 'UZS' },
    ];

    const { validRows, skippedRows } = preFilterCsvRows(rawData);
    expect(validRows.length).toBe(2);
    expect(skippedRows.length).toBe(2);
    expect(skippedRows[0].row).toBe(3);
    expect(skippedRows[1].row).toBe(4);
  });

  it('filters out rows missing Price or having Price <= 0', () => {
    const rawData = [
      { 'Part Name': 'Nexia 3 Radiator', Price: '0' }, // Price is 0
      { 'Part Name': 'Spark Dinamo', Price: '-50000' }, // Negative price
      { 'Part Name': 'Malibu 2 Kolodka', Price: '' }, // Empty price
      { 'Part Name': 'Onix Svecha', Price: '85000' }, // Valid
    ];

    const { validRows, skippedRows } = preFilterCsvRows(rawData);
    expect(validRows.length).toBe(1);
    expect(validRows[0].title).toBe('Onix Svecha');
    expect(skippedRows.length).toBe(3);
  });

  it('correctly partitions valid rows into batches of 50 for Gemini AI', () => {
    const sampleValidRows: ValidatedRow[] = Array.from({ length: 125 }, (_, i) => ({
      rowNumber: i + 2,
      title: `Ehtiyot qism #${i + 1}`,
      price: 100000 + i * 1000,
      currency: 'UZS' as const,
    }));

    const BATCH_SIZE = 50;
    const batches: ValidatedRow[][] = [];

    for (let i = 0; i < sampleValidRows.length; i += BATCH_SIZE) {
      batches.push(sampleValidRows.slice(i, i + BATCH_SIZE));
    }

    expect(batches.length).toBe(3);
    expect(batches[0].length).toBe(50);
    expect(batches[1].length).toBe(50);
    expect(batches[2].length).toBe(25);
  });

  it('extracts OEM number, condition, and dual price during normalization', () => {
    const row: ValidatedRow = {
      rowNumber: 2,
      title: 'Cobalt Old bamper 96473229 original GM',
      price: 50,
      currency: 'USD',
    };
    const rate = 12800;

    // OEM regex (requires at least one digit within the token so model names like "Cobalt" aren't matched)
    const oemMatch = row.title.match(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{6,12}\b/i);
    const oem = oemMatch ? oemMatch[0].toUpperCase() : null;

    // Condition logic
    let condition = 'NEW';
    const text = row.title.toLowerCase();
    if (text.includes('original') || text.includes('gm')) {
      condition = 'ORIGINAL';
    } else if (text.includes('b/u') || text.includes('ishlatilgan')) {
      condition = 'USED';
    }

    // Dual price
    const priceUsd = row.price;
    const priceUzs = Math.round(row.price * rate);

    expect(oem).toBe('96473229');
    expect(condition).toBe('ORIGINAL');
    expect(priceUsd).toBe(50);
    expect(priceUzs).toBe(640000);
  });
});
