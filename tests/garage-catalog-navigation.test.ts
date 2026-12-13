import { describe, expect, it } from 'vitest';
import { PART_ZONES, catalogZoneHref, parsePartZone, getPartZoneCategoryAliases } from '@/lib/part-zones';

describe('vehicle catalog navigation', () => {
  it.each(PART_ZONES)('keeps the $id part category through the URL boundary', ({ id }) => {
    const url = new URL(catalogZoneHref(id), 'https://avtopoisk.test');
    expect(url.pathname).toBe('/catalog');
    expect(url.hash).toBe('#catalog-results');
    expect(parsePartZone(url.searchParams.get('zone'))).toBe(id);
    expect(url.searchParams.has('q')).toBe(false);
    if (id !== 'all') expect(getPartZoneCategoryAliases(id).length).toBeGreaterThan(0);
  });

  it.each([null, undefined, '', 'constructor', '__proto__', 'ENGINE', 'engine&modelId=other', 'https://outside.test'])('falls back to the full catalog for unknown input %s', value => {
    expect(parsePartZone(value)).toBe('all');
    expect(catalogZoneHref(value)).toBe('/catalog?zone=all#catalog-results');
  });
});
