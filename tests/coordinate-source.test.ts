import { describe, expect, it } from 'vitest';
import { coordinateSourceLabel } from '@/lib/coordinate-source';
import { serializeListing } from '@/lib/listing-data';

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

  it('keeps database search results marked as estimates when only market coordinates are inferred', () => {
    const result = serializeListing({
      id: 'listing-1', title: 'Cobalt fara', normalizedTitle: 'cobalt fara', oemNumber: null,
      category: 'Faralar', condition: 'NEW', priceUsd: 58, priceUzs: 740000,
      currency: 'UZS', images: ['/images/parts/cobalt-headlight.svg'], status: 'ACTIVE',
      sellerId: 'seller-1', deliveryAvailable: false, deliveryDetails: null,
      contactClicks: 0, createdAt: new Date(), updatedAt: new Date(),
      seller: {
        id: 'seller-1', name: 'Andijon Avto Qismlar', phone: null, telegramUsername: null,
        region: 'Andijon viloyati', storeName: 'Andijon Avto Qismlar',
        marketName: 'Andijon avtobozori', marketRow: null, shopNumber: null,
        marketAddress: 'Andijon shahri avtobozori', locationUrl: null,
        latitude: null, longitude: null, isVerified: false, updatedAt: new Date(),
        sellerApplications: [],
      },
      compatibleModels: [],
    } as any);

    expect(result.latitude).toBeCloseTo(40.7511, 4);
    expect(result.longitude).toBeCloseTo(72.3614, 4);
    expect(result.coordinateSource).toBe('market_estimate');
  });

  it('preserves a seller-set pin and labels a shared map link separately', () => {
    const base = {
      id: 'listing-1', title: 'Cobalt fara', normalizedTitle: 'cobalt fara', oemNumber: null,
      category: 'Faralar', condition: 'NEW', priceUsd: 58, priceUzs: 740000,
      currency: 'UZS', images: [], status: 'ACTIVE', sellerId: 'seller-1',
      deliveryAvailable: false, deliveryDetails: null, contactClicks: 0,
      createdAt: new Date(), updatedAt: new Date(), compatibleModels: [],
      seller: {
        id: 'seller-1', name: 'Seller', phone: null, telegramUsername: null,
        region: 'Andijon viloyati', storeName: 'Seller', marketName: null,
        marketRow: null, shopNumber: null, marketAddress: 'Andijon shahri',
        locationUrl: null, latitude: 40.77, longitude: 72.35, isVerified: false,
        updatedAt: new Date(), sellerApplications: [],
      },
    } as any;

    expect(serializeListing(base).coordinateSource).toBe('exact_pin');
    expect(serializeListing({
      ...base,
      seller: {
        ...base.seller,
        latitude: null,
        longitude: null,
        locationUrl: 'https://maps.google.com/?q=40.1234,72.1234',
      },
    }).coordinateSource).toBe('shared_map_link');
  });
});
