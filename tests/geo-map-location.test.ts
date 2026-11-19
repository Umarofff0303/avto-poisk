import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  detectMarketFromAddress,
  parseCoordinatesFromInput,
  isValidLatLng,
  getMapNavigationUrls,
  formatStoreLocation,
  calculateDistanceKm,
  findNearestMarket,
  getYandexMapWidgetUrl,
  UZBEKISTAN_AUTO_MARKETS,
} from '@/lib/geo-map';
import { NextRequest } from 'next/server';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

describe('Geo-Map & Store Location Engine for Uzbekistan', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('1. Auto Market Detection', () => {
    it('accurately identifies Sergeli, Farhod, and regional markets from arbitrary text', () => {
      const sergeli = detectMarketFromAddress('Sergeli avtobozor, 4-qator 18-do‘kon');
      expect(sergeli).not.toBeNull();
      expect(sergeli?.id).toBe('sergeli');
      expect(sergeli?.lat).toBe(41.2235);
      expect(sergeli?.lng).toBe(69.2154);

      const farhod = detectMarketFromAddress('Toshkent shahar, Farxod bozori zapchast qatori');
      expect(farhod).not.toBeNull();
      expect(farhod?.id).toBe('farhod');

      const samarqand = detectMarketFromAddress('Samarqand avtobozor 12-bino');
      expect(samarqand).not.toBeNull();
      expect(samarqand?.id).toBe('samarqand');

      const andijon = detectMarketFromAddress('Andijon mashina bozori (Bog‘i Shamol)');
      expect(andijon).not.toBeNull();
      expect(andijon?.id).toBe('andijon');
    });

    it('returns null for unknown addresses without crashing', () => {
      expect(detectMarketFromAddress('')).toBeNull();
      expect(detectMarketFromAddress(null)).toBeNull();
      expect(detectMarketFromAddress('Noma‘lum ko‘cha 45-uy')).toBeNull();
    });
  });

  describe('2. Coordinate Parsing & Validation', () => {
    it('parses direct lat, lng strings', () => {
      const coords = parseCoordinatesFromInput('41.2235, 69.2154');
      expect(coords).not.toBeNull();
      expect(coords?.lat).toBe(41.2235);
      expect(coords?.lng).toBe(69.2154);
      expect(coords?.source).toBe('direct');
    });

    it('extracts coordinates from Yandex Maps URLs (handling lng,lat swap in Yandex query params)', () => {
      const yandexUrl = 'https://yandex.uz/maps/10335/tashkent/?ll=69.215400%2C41.223500&z=17';
      const coords = parseCoordinatesFromInput(yandexUrl);
      expect(coords).not.toBeNull();
      expect(coords?.lat).toBe(41.2235);
      expect(coords?.lng).toBe(69.2154);
      expect(coords?.source).toBe('yandex_url');
    });

    it('extracts coordinates from Google Maps URLs', () => {
      const googleUrl = 'https://www.google.com/maps/search/?api=1&query=41.2858,69.1763';
      const coords = parseCoordinatesFromInput(googleUrl);
      expect(coords).not.toBeNull();
      expect(coords?.lat).toBe(41.2858);
      expect(coords?.lng).toBe(69.1763);
      expect(coords?.source).toBe('google_url');
    });

    it('falls back to bazaar preset when map URL is absent but address mentions a market', () => {
      const coords = parseCoordinatesFromInput(null, 'Sergeli mashina bozori 5-qator');
      expect(coords).not.toBeNull();
      expect(coords?.source).toBe('market_preset');
      expect(coords?.lat).toBe(41.2235);
      expect(coords?.lng).toBe(69.2154);
      expect(coords?.marketName).toBe('Sergeli avtomobil bozori');
    });

    it('validates geographic boundary rules', () => {
      expect(isValidLatLng(41.2235, 69.2154)).toBe(true);
      expect(isValidLatLng(95, 69.2154)).toBe(false); // Lat > 90
      expect(isValidLatLng(41.2235, 200)).toBe(false); // Lng > 180
      expect(isValidLatLng(NaN, 69.2154)).toBe(false);
    });
  });

  describe('3. Map Navigation URLs & Address Formatting', () => {
    it('generates working navigation deeplinks for Yandex, Google, and OpenStreetMap', () => {
      const urls = getMapNavigationUrls({
        lat: 41.2235,
        lng: 69.2154,
        title: 'Original Zapchast',
      });

      expect(urls.yandexUrl).toContain('yandex.uz/maps');
      expect(urls.yandexUrl).toContain('69.2154,41.2235');
      expect(urls.googleUrl).toContain('google.com/maps');
      expect(urls.googleUrl).toContain('41.2235,69.2154');
      expect(urls.openStreetMapUrl).toContain('openstreetmap.org');
      expect(urls.embedMapUrl).toContain('openstreetmap.org/export/embed.html');
      expect(urls.yandexWidgetUrl).toContain('yandex.uz/map-widget/v1');
      expect(urls.yandexRouteUrl).toContain('rtext=~41.2235,69.2154');
      expect(urls.yandexMobileScheme).toContain('yandexnavi://build_route_on_map');
    });

    it('calculates Haversine distance correctly between regions', () => {
      // Distance from Tashkent (Sergeli: 41.2235, 69.2154) to Andijon (Bog'i Shamol: 40.7511, 72.3614)
      const dist = calculateDistanceKm(41.2235, 69.2154, 40.7511, 72.3614);
      expect(dist).toBeGreaterThan(250);
      expect(dist).toBeLessThan(300);

      // Same coordinates = 0km
      expect(calculateDistanceKm(41.2235, 69.2154, 41.2235, 69.2154)).toBe(0);
    });

    it('finds nearest market dynamically given buyer coordinates', () => {
      // Coords near Andijon city center
      const nearestAndijon = findNearestMarket(40.7821, 72.3442);
      expect(nearestAndijon).not.toBeNull();
      expect(nearestAndijon?.market.id).toBe('andijon');
      expect(nearestAndijon?.distanceKm).toBeLessThan(10);

      // Coords near Chilonzor, Tashkent
      const nearestTashkent = findNearestMarket(41.2750, 69.1900);
      expect(nearestTashkent).not.toBeNull();
      expect(['sergeli', 'farhod', 'oqtepa']).toContain(nearestTashkent?.market.id);
    });

    it('generates 1:1 Yandex Map Widget iframe URLs with custom zoom and markers', () => {
      const widget17 = getYandexMapWidgetUrl({ lat: 40.7511, lng: 72.3614, zoom: 17 });
      expect(widget17).toContain('https://yandex.uz/map-widget/v1/');
      expect(widget17).toContain('ll=72.361400%2C40.751100');
      expect(widget17).toContain('&z=17');
      expect(widget17).toContain('pt=72.361400,40.751100,pm2rdm');

      const widget19 = getYandexMapWidgetUrl({ lat: 40.7511, lng: 72.3614, zoom: 19 });
      expect(widget19).toContain('&z=19');
    });

    it('formats store location string cleanly', () => {
      const formatted = formatStoreLocation({
        marketName: 'Sergeli avtomobil bozori',
        marketRow: '4-qator',
        shopNumber: '18-do‘kon',
      });
      expect(formatted).toBe('Sergeli avtomobil bozori, 4-qator, 18-do‘kon');
    });
  });

  describe('4. Seller Profile API (GET & PATCH)', () => {
    const sellerId = 'seller_map_test_1';

    it('fetches seller profile with resolved coordinates on GET', async () => {
      (auth as any).mockResolvedValue({ user: { id: sellerId, role: 'SELLER' } });
      (prisma.user.findUnique as any).mockResolvedValue({
        id: sellerId,
        name: 'AvtoSergeli',
        storeName: 'AvtoSergeli Do‘koni',
        phone: '+998901112233',
        region: 'Toshkent shahar',
        marketName: 'Sergeli avtomobil bozori',
        marketRow: '3-qator',
        shopNumber: '14-do‘kon',
        marketAddress: 'Sergeli bozori',
        locationUrl: null,
        latitude: 41.2235,
        longitude: 69.2154,
        isVerified: true,
        contractNumber: 'SH-2026/012',
        role: 'SELLER',
      });

      const { GET } = await import('@/app/api/seller/profile/route');
      const req = new NextRequest('http://localhost:3000/api/seller/profile');
      const res = await GET(req);

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.profile.storeName).toBe('AvtoSergeli Do‘koni');
      expect(data.profile.latitude).toBe(41.2235);
      expect(data.profile.longitude).toBe(69.2154);
      expect(data.profile.formattedAddress).toBe('Sergeli avtomobil bozori, 3-qator, 14-do‘kon');
    });

    it('updates store coordinates and auto-parses location on PATCH', async () => {
      (auth as any).mockResolvedValue({ user: { id: sellerId, role: 'SELLER' } });
      (prisma.user.update as any).mockResolvedValue({
        id: sellerId,
        name: 'AvtoFarhod',
        storeName: 'Farhod Original Parts',
        phone: '+998909998877',
        region: 'Toshkent shahar',
        marketName: 'Farhod bozori',
        marketRow: '2-qator',
        shopNumber: '8-do‘kon',
        marketAddress: 'Farhod bozori',
        locationUrl: 'https://yandex.uz/maps/?ll=69.1763%2C41.2858',
        latitude: 41.2858,
        longitude: 69.1763,
        isVerified: true,
        contractNumber: 'SH-2026/012',
      });

      const { PATCH } = await import('@/app/api/seller/profile/route');
      const req = new NextRequest('http://localhost:3000/api/seller/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          storeName: 'Farhod Original Parts',
          locationUrl: 'https://yandex.uz/maps/?ll=69.1763%2C41.2858',
          marketRow: '2-qator',
          shopNumber: '8-do‘kon',
        }),
      });

      const res = await PATCH(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: sellerId },
          data: expect.objectContaining({
            latitude: 41.2858,
            longitude: 69.1763,
          }),
        })
      );
    });
  });
});
