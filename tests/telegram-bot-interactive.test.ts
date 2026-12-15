import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  searchListingsForBot,
  formatListingMessage,
  getMainReplyKeyboard,
  getRoleStartKeyboard,
} from '@/lib/telegram-bot';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    listing: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    carBrand: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    carModel: {
      findUnique: vi.fn(),
    },
    partRequest: {
      findUnique: vi.fn(),
    },
    systemConfig: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('@/lib/redis', () => ({
  getRedisClient: vi.fn(() => ({
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  })),
}));

import { prisma } from '@/lib/prisma';

describe('Telegram Bot Interactive Search & Location Experience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.listing.count as any).mockResolvedValue(0);
  });

  describe('1. Reply Keyboard & Command Capabilities', () => {
    it('creates compact 2x2 persistent reply keyboard for zero-click navigation', () => {
      const keyboard = getMainReplyKeyboard();
      expect(keyboard).toBeDefined();

      const json = JSON.stringify(keyboard);
      expect(json).toContain('Detal qidirish');
      expect(json).toContain('So‘rov qoldirish');
      expect(json).toContain('Avto ro‘yxat');
      expect(json).toContain('Yordam / Aloqa');
      expect(json).toContain('resize_keyboard');
      expect(json).toContain('is_persistent');
    });

    it('shows only the linked account role destination in the start menu', () => {
      const adminMenu = JSON.stringify(getRoleStartKeyboard('ADMIN'));
      const sellerMenu = JSON.stringify(getRoleStartKeyboard('SELLER'));
      const buyerMenu = JSON.stringify(getRoleStartKeyboard('BUYER'));

      expect(adminMenu).toContain('/admin');
      expect(adminMenu).toContain('/compare');
      expect(adminMenu).not.toContain('/seller/');
      expect(sellerMenu).toContain('/seller/listings');
      expect(sellerMenu).toContain('/seller/requests');
      for (const path of ['/seller/listings/new', '/seller/profile', '/seller/import', '/seller/wallet', 'stock:0']) {
        expect(sellerMenu).toContain(path);
        expect(buyerMenu).not.toContain(path);
      }
      expect(sellerMenu).not.toContain('/seller/location');
      expect(sellerMenu).toContain('/compare');
      expect(sellerMenu).not.toContain('/admin');
      expect(buyerMenu).toContain('/seller/register');
      expect(buyerMenu).toContain('/compare');
      expect(buyerMenu).not.toContain('/admin');
      expect(buyerMenu).not.toContain('/seller/listings');
    });
  });

  describe('2. In-Chat Spare Parts Search with Geo-Location Proximity', () => {
    it('finds active listings and formats store location, price, and Yandex map route', async () => {
      const mockListings = [
        {
          id: 'list-1',
          title: 'Cobalt Old Bamper (Oq)',
          normalizedTitle: 'cobalt old bamper',
          oemNumber: '95473210',
          category: 'Kuzov',
          condition: 'NEW',
          priceUsd: 45,
          priceUzs: 576000,
          currency: 'USD',
          images: ['https://cdn.avtopoisk.uz/photos/cobalt-bumper.webp'],
          description: 'Original GM Cobalt bamper, oq rangda.',
          sellerId: 'seller-1',
          seller: {
            id: 'seller-1',
            name: 'Sergeli GM Parts',
            storeName: 'GM Mega Store',
            phone: '+998901234567',
            telegramUsername: 'gm_sergeli_store',
            marketName: 'Sergeli avtomobil bozori',
            marketRow: '4-qator',
            shopNumber: '12-do‘kon',
            marketAddress: 'Sergeli avtobozor, 4-qator, 12-do‘kon',
            locationUrl: 'https://yandex.uz/maps/?pt=69.2154,41.2235',
            latitude: 41.2235,
            longitude: 69.2154,
            region: 'Toshkent shahar',
          },
          compatibleModels: [],
        },
      ];

      (prisma.listing.findMany as any).mockResolvedValue(mockListings);

      // User location at Farhod market (lat: 41.2858, lng: 69.1763)
      const results = await searchListingsForBot({
        query: 'Cobalt bamper',
        userCoords: { lat: 41.2858, lng: 69.1763 },
      });

      expect(results).toHaveLength(1);
      const item = results[0];
      expect(item.listing.title).toBe('Cobalt Old Bamper (Oq)');
      expect(item.distanceKm).toBeGreaterThan(0); // ~7.7 km from Farhod to Sergeli
      expect(item.storeLocation).toContain('Sergeli avtomobil bozori');
      expect(item.storeLocation).toContain('4-qator');
      expect(item.storeLocation).toContain('12-do‘kon');

      const message = formatListingMessage(item);
      expect(message.text).toContain('Cobalt Old Bamper (Oq)');
      expect(message.text).toMatch(/576[\s\u00a0]000 so‘m/);
      expect(message.text).toContain('GM Mega Store');
      expect(message.text).toContain('Sergeli avtomobil bozori');
      expect(message.text).toContain('Masofa:');
      expect(message.text).toContain('+998901234567');
      expect(message.photoUrl).toBe('https://cdn.avtopoisk.uz/photos/cobalt-bumper.webp');

      const keyboardJson = JSON.stringify(message.keyboard);
      expect(keyboardJson).toContain('Batafsil');
      expect(keyboardJson).toContain('/listings/list-1');
      expect(keyboardJson).toContain('Xaritada ko‘rish');
      expect(keyboardJson).toContain('Telegram');
      expect(keyboardJson).toContain('Qo‘ng‘iroq');
      expect(keyboardJson).toContain('576%20000');
    });

    it('sorts listings nearest to user when multiple stores have the part', async () => {
      const mockListings = [
        {
          id: 'list-far',
          title: 'Gentra Radiator',
          priceUsd: 35,
          priceUzs: 448000,
          condition: 'NEW',
          seller: {
            storeName: 'Samarqand Radiators',
            region: 'Samarqand',
            latitude: 39.6742,
            longitude: 66.9248,
          },
          compatibleModels: [],
        },
        {
          id: 'list-near',
          title: 'Gentra Radiator OEM',
          priceUsd: 38,
          priceUzs: 486400,
          condition: 'ORIGINAL',
          seller: {
            storeName: 'Farhod Radiator Markazi',
            region: 'Toshkent shahar',
            latitude: 41.2858,
            longitude: 69.1763,
          },
          compatibleModels: [],
        },
      ];

      (prisma.listing.findMany as any).mockResolvedValue(mockListings);

      // User is in Tashkent near Farhod market (41.2860, 69.1760)
      const results = await searchListingsForBot({
        query: 'Gentra radiator',
        userCoords: { lat: 41.286, lng: 69.176 },
      });

      expect(results).toHaveLength(2);
      // Nearest store (Farhod ~0.1 km) must be first, far store (Samarqand ~270 km) must be second
      expect(results[0].listing.id).toBe('list-near');
      expect(results[0].distanceKm).toBeLessThan(1);
      expect(results[1].listing.id).toBe('list-far');
      expect(results[1].distanceKm).toBeGreaterThan(200);
    });

    it('falls back to regional market coordinates when seller has no direct latitude/longitude', async () => {
      const mockListings = [
        {
          id: 'list-sergeli-fallback',
          title: 'Spark Moy Filtri',
          priceUsd: 3,
          priceUzs: 38000,
          condition: 'NEW',
          seller: {
            storeName: 'Sergeli Zapchastlar',
            region: 'Toshkent shahar (Sergeli)',
            marketAddress: 'Sergeli avtobozor 2-blok',
            latitude: null,
            longitude: null,
          },
          compatibleModels: [],
        },
      ];

      (prisma.listing.findMany as any).mockResolvedValue(mockListings);

      const results = await searchListingsForBot({
        query: 'Spark moy filtri',
        userCoords: { lat: 41.2858, lng: 69.1763 },
      });

      expect(results).toHaveLength(1);
      // Resolved to Sergeli preset (41.2235, 69.2154)
      expect(results[0].lat).toBeCloseTo(41.2235, 3);
      expect(results[0].lng).toBeCloseTo(69.2154, 3);
      expect(results[0].distanceKm).toBeGreaterThan(0);
    });
  });
});
