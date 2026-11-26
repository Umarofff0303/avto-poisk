import { formatSpaceGroupedNumber, parsePriceNumber } from '@/lib/format-price';

export interface ShareablePartItem {
  id: string;
  title: string;
  oemNumber?: string | null;
  priceUzs: number;
  priceUsd: number;
  carModels?: string[];
}

export function parseSharedPartIds(rawParam: string | null | undefined): string[] {
  if (!rawParam) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const segment of rawParam.split(',')) {
    const id = segment.trim();
    if (/^[a-zA-Z0-9_-]{4,64}$/.test(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
      if (result.length >= 50) break;
    }
  }
  return result;
}

export function buildPartsListSharePath(ids: string[]): string {
  const clean = parseSharedPartIds(ids.join(','));
  return clean.length ? `/parts-list?ids=${encodeURIComponent(clean.join(','))}` : '/parts-list';
}

export function calculatePartsListTotals(items: Pick<ShareablePartItem, 'priceUzs' | 'priceUsd'>[]) {
  let totalUzs = 0;
  let totalUsd = 0;
  let pricedUzsCount = 0;
  let pricedUsdCount = 0;
  let negotiableUzsCount = 0;
  let negotiableUsdCount = 0;

  for (const item of items) {
    const uzs = parsePriceNumber(item.priceUzs);
    if (uzs !== null && uzs > 0) {
      totalUzs += uzs;
      pricedUzsCount += 1;
    } else {
      negotiableUzsCount += 1;
    }

    const usd = parsePriceNumber(item.priceUsd);
    if (usd !== null && usd > 0) {
      totalUsd += usd;
      pricedUsdCount += 1;
    } else {
      negotiableUsdCount += 1;
    }
  }

  return {
    totalUzs: Math.round(totalUzs),
    totalUsd: Number(totalUsd.toFixed(2)),
    pricedUzsCount,
    pricedUsdCount,
    negotiableUzsCount,
    negotiableUsdCount,
  };
}

export function buildPartsListExportText(
  items: ShareablePartItem[],
  currency: 'UZS' | 'USD',
  shareUrl?: string
): string {
  if (!items.length) return '';
  const totals = calculatePartsListTotals(items);
  const lines = [`AvtoPoisk — Ehtiyot qismlar ro‘yxati (${items.length} ta):`];

  items.forEach((item, index) => {
    const priceLabel = currency === 'UZS'
      ? (item.priceUzs > 0 ? `${formatSpaceGroupedNumber(item.priceUzs)} so'm` : 'Kelishiladi')
      : (item.priceUsd > 0 ? `$${item.priceUsd.toFixed(2)}` : 'Kelishiladi');
    const oemPart = item.oemNumber ? ` · OEM: ${item.oemNumber}` : '';
    lines.push(`${index + 1}. ${item.title} [${priceLabel}]${oemPart}`);
  });

  const totalLabel = currency === 'UZS'
    ? (totals.pricedUzsCount > 0 ? `${formatSpaceGroupedNumber(totals.totalUzs)} so'm` : 'Kelishiladi')
    : (totals.pricedUsdCount > 0 ? `$${totals.totalUsd.toFixed(2)}` : 'Kelishiladi');
  const negotiableCount = currency === 'UZS' ? totals.negotiableUzsCount : totals.negotiableUsdCount;
  const suffix = negotiableCount > 0 && (currency === 'UZS' ? totals.pricedUzsCount > 0 : totals.pricedUsdCount > 0)
    ? ` (+${negotiableCount} ta kelishiladi)`
    : '';
  lines.push(`Jami: ${totalLabel}${suffix}`);

  if (shareUrl) {
    lines.push(`Havola: ${shareUrl}`);
  }
  return lines.join('\n');
}

export function buildBulkRequestQueryFromParts(items: Pick<ShareablePartItem, 'title'>[]): string {
  if (!items.length) return '';
  const titles = items.slice(0, 3).map((item) => item.title.trim()).filter(Boolean);
  const base = titles.join(', ');
  const extra = items.length > 3 ? ` (+${items.length - 3} ta detal)` : '';
  const full = `${base}${extra}`.trim();
  return full.length > 180 ? `${full.slice(0, 177)}...` : full;
}
