import { describe, expect, it } from 'vitest';
import { coordinateSourceLabel } from '@/lib/coordinate-source';

describe('store coordinate accuracy labels', () => {
  it('calls a seller-selected pin an exact store address', () => {
    expect(coordinateSourceLabel('exact_pin')).toBe('Aniq do‘kon manzili');
  });

  it('clearly labels a market estimate as GPS-unverified', () => {
    expect(coordinateSourceLabel('market_estimate')).toBe('Taxminiy avtobozor markazi (GPS aniqlanmagan)');
  });

  it('does not call a shared map URL an exact seller pin', () => {
    expect(coordinateSourceLabel('shared_map_link')).toBe('Sotuvchi yuborgan xarita havolasi');
  });
});
