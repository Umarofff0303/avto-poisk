import { describe, expect, it } from 'vitest';
import {
  buildCatalogUrlSearchParams,
  buildRequestBridgeHref,
  parseCatalogUrlFilters,
} from '@/lib/catalog-url-state';
import { sellerTelegramLink } from '@/lib/catalog';

describe('catalog URL filter synchronization', () => {
  it('round-trips active search filters cleanly through URLSearchParams', () => {
    const initial = {
      q: 'Cobalt fara',
      modelId: 'model-cobalt-1',
      year: 2023,
      zone: 'electrics' as const,
      condition: 'NEW' as const,
      origin: 'ORIGINAL' as const,
      fitOnly: true,
      region: 'Toshkent shahar',
      minPrice: '100000',
      maxPrice: '900000',
      delivery: true,
      sort: 'price_asc' as const,
      viewMode: 'map' as const,
    };

    const params = buildCatalogUrlSearchParams(initial);
    expect(params.get('q')).toBe('Cobalt fara');
    expect(params.get('modelId')).toBe('model-cobalt-1');
    expect(params.get('year')).toBe('2023');
    expect(params.get('zone')).toBe('electrics');
    expect(params.get('condition')).toBe('NEW');
    expect(params.get('origin')).toBe('ORIGINAL');
    expect(params.get('fitOnly')).toBe('true');
    expect(params.get('region')).toBe('Toshkent shahar');
    expect(params.get('delivery')).toBe('true');
    expect(params.get('sort')).toBe('price_asc');
    expect(params.get('view')).toBe('map');

    expect(parseCatalogUrlFilters(params)).toEqual(initial);
  });

  it('omits default values from serialized URL and safely rejects invalid params', () => {
    const params = buildCatalogUrlSearchParams({
      q: '  ',
      zone: 'all',
      condition: '',
      origin: '',
      fitOnly: false,
      region: '',
      minPrice: '',
      maxPrice: '',
      delivery: false,
      sort: 'newest',
      viewMode: 'grid',
    });
    expect(params.toString()).toBe('');

    const parsed = parseCatalogUrlFilters(
      new URLSearchParams('zone=invalid&condition=FAKE&region=Mars&minPrice=-50&sort=bad&view=unknown&year=2022')
    );
    expect(parsed).toEqual({
      q: '',
      modelId: undefined,
      year: undefined,
      zone: 'all',
      condition: '',
      origin: '',
      fitOnly: false,
      region: '',
      minPrice: '',
      maxPrice: '',
      delivery: false,
      sort: 'newest',
      viewMode: 'grid',
    });
  });

  it('builds /requests search-to-request bridge links and rich Telegram templates', () => {
    expect(buildRequestBridgeHref({ q: 'Cobalt amortizator', modelId: 'mod-1', year: 2021 })).toBe(
      '/requests?create=1&q=Cobalt+amortizator&modelId=mod-1&year=2021'
    );
    expect(buildRequestBridgeHref({ q: '' })).toBe('/requests?create=1');

    const link = sellerTelegramLink(
      { telegramUsername: '@sergeli_parts' },
      'Cobalt old bamper',
      '95188218',
      "450 000 so'm"
    );
    expect(link).toContain('https://t.me/sergeli_parts?text=');
    const decoded = decodeURIComponent(link!.split('?text=')[1]);
    expect(decoded).toContain('Cobalt old bamper');
    expect(decoded).toContain("450 000 so'm");
    expect(decoded).toContain('95188218');
  });
});
