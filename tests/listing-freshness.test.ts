import { describe, it, expect } from 'vitest';
import { formatListingFreshness } from '@/lib/listing-freshness';

describe('Listing Freshness & Seller Activity Formatting', () => {
  const now = new Date('2026-11-26T12:00:00Z').getTime();

  it('marks recent activity within 3 hours as Bugun onlayn', () => {
    const info = formatListingFreshness(
      new Date('2026-11-20T10:00:00Z'),
      new Date('2026-11-26T10:30:00Z'),
      now
    );
    expect(info).toEqual({ label: 'Bugun onlayn', isRecent: true, isStale: false });
  });

  it('formats same-day hours, yesterday, and days cleanly', () => {
    expect(formatListingFreshness(new Date('2026-11-26T06:00:00Z'), null, now)).toEqual({
      label: '6 soat oldin faol',
      isRecent: true,
      isStale: false,
    });
    expect(formatListingFreshness(new Date('2026-11-25T10:00:00Z'), null, now)).toEqual({
      label: 'Kecha yangilangan',
      isRecent: false,
      isStale: false,
    });
    expect(formatListingFreshness(new Date('2026-11-22T12:00:00Z'), null, now)).toEqual({
      label: '4 kun oldin yangilangan',
      isRecent: false,
      isStale: false,
    });
  });

  it('flags listings older than 14 days as stale', () => {
    const info = formatListingFreshness(new Date('2026-11-01T12:00:00Z'), null, now);
    expect(info).toEqual({ label: '3 hafta oldin yangilangan', isRecent: false, isStale: true });
  });
});
