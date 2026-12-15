import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    listing: {
      findMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from '@/lib/prisma';
import { clearLoadGuardCachesForTests } from '@/lib/load-guard';
import { GET as getMap } from '@/app/api/map/route';
import { GET as getStoreDetail } from '@/app/api/map/stores/[id]/route';

describe('Map API & Store Zoom Deep-Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearLoadGuardCachesForTests();
  });

  const mockListings = [
    {
      id: 'listing_andijan_1',
      title: 'Cobalt Old Amortizator',
      oemNumber: '95077490',
      category: 'suspension',
      condition: 'NEW',
      priceUzs: 350000,
      priceUsd: 28,
      currency: 'UZS',
      images: ['/cobalt-shock.jpg'],
      deliveryAvailable: true,
      seller: {
        id: 'seller_andijan',
        name: 'Andijon Do‘koni',
        phone: '+998901234567',
        region: 'Andijon',
        storeName: 'Andijon Avto Zapchast',
        marketName: 'Andijon mashina bozori (Bog‘i Shamol)',
        marketRow: '3-qator',
        shopNumber: '15-do‘kon',
        marketAddress: 'Bog‘i Shamol, 3-qator, 15-do‘kon',
        addressNote: 'Markaziy darvoza yonida',
        locationUrl: 'https://yandex.uz/maps/10329/andijan',
        latitude: 40.7511,
        longitude: 72.3614,
        isVerified: true,
        sellerReviews: [{ rating: 5 }, { rating: 5 }],
      },
      compatibleModels: [
        { carModel: { name: 'Cobalt', brand: { name: 'Chevrolet' } } },
      ],
      createdAt: new Date(),
    },
    {
      id: 'listing_sergeli_1',
      title: 'Lacetti Old Fara',
      oemNumber: '96540153',
      category: 'lights',
      condition: 'ORIGINAL',
      priceUzs: 650000,
      priceUsd: 52,
      currency: 'UZS',
      images: ['/lacetti-headlight.jpg'],
      deliveryAvailable: false,
      seller: {
        id: 'seller_sergeli',
        name: 'Sergeli Do‘koni',
        phone: '+998907654321',
        region: 'Toshkent shahar',
        storeName: 'Sergeli GM Parts',
        marketName: 'Sergeli avtomobil bozori',
        marketRow: '4-qator',
        shopNumber: '12-do‘kon',
        marketAddress: 'Sergeli bozori, 4-qator, 12-do‘kon',
        addressNote: '4-blok o‘rtasida',
        locationUrl: 'https://yandex.uz/maps/10335/tashkent',
        latitude: 41.2235,
        longitude: 69.2154,
        isVerified: true,
        sellerReviews: [{ rating: 4 }],
      },
      compatibleModels: [
        { carModel: { name: 'Lacetti', brand: { name: 'Chevrolet' } } },
      ],
      createdAt: new Date(),
    },
  ];

  it('filters by region (Andijon) and centers on Andijon Bog‘i Shamol market', async () => {
    (prisma.listing.findMany as any).mockResolvedValue([mockListings[0]]);

    const req = new NextRequest('http://localhost/api/map?region=Andijon');
    const res = await getMap(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.center.region).toBe('Andijon');
    expect(data.center.lat).toBeCloseTo(40.7511, 2);
    expect(data.center.lng).toBeCloseTo(72.3614, 2);
    expect(data.stores.length).toBe(1);
    expect(data.stores[0].storeName).toBe('Andijon Avto Zapchast');
    expect(data.stores[0].marketRow).toBe('3-qator');
    expect(data.stores[0].shopNumber).toBe('15-do‘kon');
    expect(data.stores[0].yandexRouteUrl).toContain('40.7511');
    expect(data.stores[0].yandexRouteUrl).toContain('72.3614');
  });

  it('calculates distance and sorts stores nearest to user coordinates', async () => {
    (prisma.listing.findMany as any).mockResolvedValue(mockListings);

    // User is located near Sergeli market (Tashkent)
    const req = new NextRequest('http://localhost/api/map?lat=41.22&lng=69.21');
    const res = await getMap(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.stores.length).toBe(2);
    // Sergeli should be nearest (< 2 km)
    expect(data.stores[0].sellerId).toBe('seller_sergeli');
    expect(data.stores[0].distanceKm).toBeLessThan(5);
    // Andijon should be farther (~260-300 km)
    expect(data.stores[1].sellerId).toBe('seller_andijan');
    expect(data.stores[1].distanceKm).toBeGreaterThan(200);
  });

  it('filters strictly within bounding box when zooming or panning map', async () => {
    (prisma.listing.findMany as any).mockResolvedValue(mockListings);

    // Bounding box only enclosing Tashkent area
    const req = new NextRequest(
      'http://localhost/api/map?minLat=41.15&maxLat=41.35&minLng=69.10&maxLng=69.35'
    );
    const res = await getMap(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    // Only Sergeli falls inside Tashkent bounds; Andijon is excluded
    expect(data.stores.length).toBe(1);
    expect(data.stores[0].sellerId).toBe('seller_sergeli');
  });


  it('labels persisted seller coordinates separately from market estimates', async () => {
    (prisma.listing.findMany as any).mockResolvedValue([
      mockListings[0],
      { ...mockListings[1], seller: { ...mockListings[1].seller, latitude: null, longitude: null } },
    ]);

    const res = await getMap(new NextRequest('http://localhost/api/map'));
    const data = await res.json();
    expect(data.stores.find((store: any) => store.sellerId === 'seller_andijan').coordinateSource).toBe('exact_pin');
    expect(data.stores.find((store: any) => store.sellerId === 'seller_sergeli').coordinateSource).toBe('market_estimate');
  });


  it('uses exact coordinates in a seller map link before an estimated market center', async () => {
    (prisma.listing.findMany as any).mockResolvedValue([{
      ...mockListings[0],
      seller: {
        ...mockListings[0].seller,
        latitude: null,
        longitude: null,
        locationUrl: 'https://yandex.uz/maps/?ll=72.1234%2C40.1234',
      },
    }]);
    const res = await getMap(new NextRequest('http://localhost/api/map'));
    const data = await res.json();
    expect(data.stores[0].coordinateSource).toBe('shared_map_link');
    expect(data.stores[0].latitude).toBeCloseTo(40.1234, 4);
    expect(data.stores[0].longitude).toBeCloseTo(72.1234, 4);
  });

  it('returns full store details and inventory on GET /api/map/stores/[id]', async () => {
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'seller_andijan',
      name: 'Andijon Do‘koni',
      email: 'andijon@avtopoisk.uz',
      phone: '+998901234567',
      region: 'Andijon',
      storeName: 'Andijon Avto Zapchast',
      marketName: 'Andijon mashina bozori (Bog‘i Shamol)',
      marketRow: '3-qator',
      shopNumber: '15-do‘kon',
      marketAddress: 'Bog‘i Shamol, 3-qator, 15-do‘kon',
      addressNote: 'Markaziy darvoza yonida',
      latitude: 40.7511,
      longitude: 72.3614,
      isVerified: true,
      specializationBrands: ['Chevrolet'],
      createdAt: new Date(),
      sellerReviews: [{ id: 'rev_1', rating: 5, comment: 'A’lo do‘kon', buyerName: 'Ali' }],
      listings: [
        {
          id: 'item_1',
          title: 'Cobalt Old Amortizator',
          oemNumber: '95077490',
          category: 'suspension',
          condition: 'NEW',
          priceUzs: 350000,
          priceUsd: 28,
          currency: 'UZS',
          images: ['/shock.jpg'],
          deliveryAvailable: true,
          createdAt: new Date(),
          compatibleModels: [{ carModel: { name: 'Cobalt', brand: { name: 'Chevrolet' } } }],
        },
      ],
    });

    const req = new NextRequest('http://localhost/api/map/stores/seller_andijan');
    const res = await getStoreDetail(req, { params: Promise.resolve({ id: 'seller_andijan' }) });
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.store.storeName).toBe('Andijon Avto Zapchast');
    expect(data.store.marketRow).toBe('3-qator');
    expect(data.store.shopNumber).toBe('15-do‘kon');
    expect(data.store.yandexRouteUrl).toContain('rtext=~40.7511,72.3614');
    expect(data.listings.length).toBe(1);
    expect(data.listings[0].title).toBe('Cobalt Old Amortizator');
  });
});
