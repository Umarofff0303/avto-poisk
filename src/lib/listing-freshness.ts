export interface ListingFreshnessInfo {
  label: string;
  isRecent: boolean;
  isStale: boolean;
}

function toTimestamp(value: string | number | Date | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Formats seller activity or listing refresh timestamp into concise Uzbek trust text
 * so buyers can gauge whether an item is actively maintained before calling.
 */
export function formatListingFreshness(
  listingUpdatedAt?: string | number | Date | null,
  sellerLastActiveAt?: string | number | Date | null,
  nowMs: number = Date.now()
): ListingFreshnessInfo | null {
  const listingTs = toTimestamp(listingUpdatedAt);
  const sellerTs = toTimestamp(sellerLastActiveAt);
  const latestTs = Math.max(listingTs ?? -Infinity, sellerTs ?? -Infinity);
  if (!Number.isFinite(latestTs)) return null;

  const diffMs = Math.max(0, nowMs - latestTs);
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (hours < 3) {
    return { label: 'Bugun onlayn', isRecent: true, isStale: false };
  }
  if (hours < 24) {
    return { label: `${hours} soat oldin faol`, isRecent: true, isStale: false };
  }
  if (days === 1) {
    return { label: 'Kecha yangilangan', isRecent: false, isStale: false };
  }
  if (days < 7) {
    return { label: `${days} kun oldin yangilangan`, isRecent: false, isStale: false };
  }
  if (days < 14) {
    return { label: '1 hafta oldin yangilangan', isRecent: false, isStale: false };
  }
  const weeks = Math.floor(days / 7);
  return { label: `${weeks} hafta oldin yangilangan`, isRecent: false, isStale: true };
}
