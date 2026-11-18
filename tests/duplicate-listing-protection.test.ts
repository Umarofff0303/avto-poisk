import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    systemConfig: {
      findUnique: vi.fn(),
    },
    listing: {
      findFirst: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/lib/meilisearch', () => ({
  indexListing: vi.fn().mockResolvedValue(true),
}));

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { POST } from '@/app/api/seller/listings/route';

describe('Duplicate Listing Anti-Spam Protection', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('rejects duplicate active listing with same seller, normalized title, and OEM code with 409', async () => {
    (auth as any).mockResolvedValue({
      user: { id: 'seller-100', role: 'SELLER' },
    });

    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'seller-100',
      role: 'SELLER',
      freeQuotaUsed: 0,
      walletBalance: 100000,
    });

    (prisma.systemConfig.findUnique as any).mockResolvedValue({
      id: 'singleton',
      freeListingLimit: 20,
      chargeMode: 'FREE',
      usdToUzsRate: 12800,
    });

    // Existing active listing with same normalized title and OEM
    (prisma.listing.findFirst as any).mockResolvedValue({
      id: 'existing-listing-1',
      title: 'Kapot Cobalt',
      oemNumber: '96543210',
    });

    const req = new NextRequest('http://localhost:3000/api/seller/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Kapot Cobalt',
        oemNumber: '96543210',
        price: '150000',
        currency: 'UZS',
        carModelIds: ['cobalt-model-1'],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error).toBe('DUPLICATE_LISTING');
    expect(json.existingListingId).toBe('existing-listing-1');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('allows creating listing if no existing active listing with same title and OEM', async () => {
    (auth as any).mockResolvedValue({
      user: { id: 'seller-100', role: 'SELLER' },
    });

    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'seller-100',
      role: 'SELLER',
      freeQuotaUsed: 0,
      walletBalance: 100000,
    });

    (prisma.systemConfig.findUnique as any).mockResolvedValue({
      id: 'singleton',
      freeListingLimit: 20,
      chargeMode: 'FREE',
      usdToUzsRate: 12800,
    });

    // No duplicate found
    (prisma.listing.findFirst as any).mockResolvedValue(null);

    (prisma.$transaction as any).mockImplementation(async (callback: any) => {
      return callback({
        user: { update: vi.fn() },
        listing: {
          create: vi.fn().mockResolvedValue({
            id: 'new-listing-99',
            title: 'Kapot Cobalt',
            normalizedTitle: 'kapot cobalt',
            oemNumber: '96543210',
            priceUsd: 11.72,
            priceUzs: 150000,
            currency: 'UZS',
            status: 'ACTIVE',
            images: [],
            createdAt: new Date(),
            compatibleModels: [],
          }),
        },
      });
    });

    const req = new NextRequest('http://localhost:3000/api/seller/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Kapot Cobalt',
        oemNumber: '96543210',
        price: '150000',
        currency: 'UZS',
        carModelIds: ['cobalt-model-1'],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.listingId).toBe('new-listing-99');
  });
});
