import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    listing: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from '@/lib/prisma';
import { generateMetadata } from '@/app/listings/[id]/page';

describe('Listing SEO & Telegram OpenGraph Metadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const listingId = 'list_cobalt_bumper';

  it('generates rich OpenGraph title, description with price, and car models for Telegram link previews', async () => {
    (prisma.listing.findUnique as any).mockResolvedValue({
      id: listingId,
      title: 'Old bamper Cobalt',
      priceUzs: 420000,
      priceUsd: 32.81,
      images: ['https://storage.avtopoisk.uz/cobalt-bumper.webp'],
      seller: {
        name: 'Ravshan',
        storeName: 'Cobalt Tuning Sergeli',
        region: 'Toshkent shahar',
      },
      compatibleModels: [
        { carModel: { name: 'Cobalt', brand: { name: 'Chevrolet' } } },
      ],
    });

    const metadata = await generateMetadata({ params: Promise.resolve({ id: listingId }) });

    expect(metadata.title).toContain('Old bamper Cobalt');
    expect(metadata.title).toMatch(/420[\s\u00A0]000 so‘m/);
    expect(metadata.description).toContain('Chevrolet Cobalt');
    expect(metadata.description).toContain('Cobalt Tuning Sergeli');
    const images = metadata.openGraph?.images as any[];
    expect(images?.[0]).toEqual(
      expect.objectContaining({ url: 'https://storage.avtopoisk.uz/cobalt-bumper.webp' })
    );
  });

  it('handles not found listings gracefully with fallback title', async () => {
    (prisma.listing.findUnique as any).mockResolvedValue(null);

    const metadata = await generateMetadata({ params: Promise.resolve({ id: 'non_existent' }) });

    expect(metadata.title).toBe('E‘lon topilmadi — AvtoPoisk');
  });
});
