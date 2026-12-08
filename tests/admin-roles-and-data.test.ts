import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  sellerAppFindFirst: vi.fn(),
  sellerAppUpdate: vi.fn(),
  userCount: vi.fn(),
  listingCount: vi.fn(),
  partRequestCount: vi.fn(),
  requestOfferCount: vi.fn(),
  sellerApplicationCount: vi.fn(),
  topUpRequestCount: vi.fn(),
  walletTransactionCount: vi.fn(),
  carBrandCount: vi.fn(),
  carModelCount: vi.fn(),
  sellerReviewCount: vi.fn(),
  systemConfigCount: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: { findUnique: mocks.userFindUnique, update: mocks.userUpdate },
        sellerApplication: { findFirst: mocks.sellerAppFindFirst, update: mocks.sellerAppUpdate },
      }),
    user: { count: mocks.userCount },
    listing: { count: mocks.listingCount },
    partRequest: { count: mocks.partRequestCount },
    requestOffer: { count: mocks.requestOfferCount },
    sellerApplication: { count: mocks.sellerApplicationCount },
    topUpRequest: { count: mocks.topUpRequestCount },
    walletTransaction: { count: mocks.walletTransactionCount },
    carBrand: { count: mocks.carBrandCount },
    carModel: { count: mocks.carModelCount },
    sellerReview: { count: mocks.sellerReviewCount },
    systemConfig: { count: mocks.systemConfigCount },
  },
}));

describe('Admin unified roles and database explorer access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows an ADMIN session from standard login to query /api/admin/data', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });
    mocks.userCount.mockResolvedValue(4);
    mocks.listingCount.mockResolvedValue(10);
    mocks.partRequestCount.mockResolvedValue(2);
    mocks.requestOfferCount.mockResolvedValue(3);
    mocks.sellerApplicationCount.mockResolvedValue(1);
    mocks.topUpRequestCount.mockResolvedValue(0);
    mocks.walletTransactionCount.mockResolvedValue(5);
    mocks.carBrandCount.mockResolvedValue(12);
    mocks.carModelCount.mockResolvedValue(48);
    mocks.sellerReviewCount.mockResolvedValue(1);
    mocks.systemConfigCount.mockResolvedValue(1);

    const { GET } = await import('@/app/api/admin/data/route');
    const req = new NextRequest('http://localhost:3000/api/admin/data?table=overview');
    const res = await GET(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.totals.users).toBe(4);
  });

  it('prevents an admin from demoting themselves via PATCH /api/admin/sellers', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });

    const { PATCH } = await import('@/app/api/admin/sellers/route');
    const req = new NextRequest('http://localhost:3000/api/admin/sellers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'admin-1', role: 'BUYER' }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(400);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it('approves pending seller application automatically when promoting user to SELLER', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'admin-1', role: 'ADMIN' } });
    mocks.userFindUnique.mockResolvedValue({
      id: 'buyer-1',
      walletBalance: 0,
      storeName: null,
      contractNumber: null,
      phone: null,
      region: null,
      specializationBrands: [],
    });
    mocks.sellerAppFindFirst.mockResolvedValue({
      id: 'app-1',
      storeName: 'Sergeli Zapchast',
      phone: '+998901234567',
      region: 'Toshkent',
      specializationBrands: ['Chevrolet'],
    });
    mocks.userUpdate.mockResolvedValue({
      id: 'buyer-1',
      role: 'SELLER',
      telegramId: null,
      walletBalance: 0,
    });

    const { PATCH } = await import('@/app/api/admin/sellers/route');
    const req = new NextRequest('http://localhost:3000/api/admin/sellers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'buyer-1', role: 'SELLER' }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(200);
    expect(mocks.sellerAppUpdate).toHaveBeenCalledWith({
      where: { id: 'app-1' },
      data: expect.objectContaining({ status: 'APPROVED', reviewedBy: 'admin-1' }),
    });
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: 'buyer-1' },
      data: expect.objectContaining({
        role: 'SELLER',
        storeName: 'Sergeli Zapchast',
        phone: '+998901234567',
      }),
    });
  });
});
