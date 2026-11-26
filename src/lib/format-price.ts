/**
 * Deterministic price parsing and Uzbekistan-market currency formatting.
 * Uses explicit space grouping (`1 250 000`) instead of locale-dependent ICU
 * separators so browsers and Node render identical spacing.
 */
export function parsePriceNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(numeric) ? numeric : null;
}

export function formatSpaceGroupedNumber(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function isNegotiablePrice(
  priceUzs: number | string | null | undefined,
  priceUsd: number | string | null | undefined,
  preferredCurrency?: 'UZS' | 'USD',
): boolean {
  const uzs = parsePriceNumber(priceUzs);
  const usd = parsePriceNumber(priceUsd);
  if (preferredCurrency === 'UZS') return uzs === null || uzs <= 0;
  if (preferredCurrency === 'USD') return usd === null || usd <= 0;
  return (uzs === null || uzs <= 0) && (usd === null || usd <= 0);
}

export function formatUzsPrice(value: number | string | null | undefined): string {
  const num = parsePriceNumber(value);
  if (num === null || num <= 0) return 'Kelishiladi';
  return `${formatSpaceGroupedNumber(num)} so'm`;
}

export function formatUsdPrice(value: number | string | null | undefined): string {
  const num = parsePriceNumber(value);
  if (num === null || num <= 0) return 'Kelishiladi';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
}
