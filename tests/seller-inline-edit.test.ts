import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
const mocks = vi.hoisted(() => ({
  auth: vi.fn(), user: vi.fn(), index: vi.fn(), transaction: vi.fn(),
  tx: { listing: { findFirst: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() }, systemConfig: { findUnique: vi.fn() } },
}));
vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: mocks.user }, $transaction: mocks.transaction } }));
vi.mock('@/lib/meilisearch', () => ({ indexListing: mocks.index }));
import { PATCH } from '@/app/api/seller/listings/[id]/route';
const updatedAt = '2026-11-17T10:00:00.000Z';
function request(body: unknown) { return new NextRequest('http://localhost/api/seller/listings/part-1', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
const params = { params: Promise.resolve({ id: 'part-1' }) };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'seller-1', role: 'SELLER' } });
  mocks.user.mockResolvedValue({ role: 'SELLER' });
  mocks.transaction.mockImplementation((fn: (tx: typeof mocks.tx) => unknown) => fn(mocks.tx));
  mocks.tx.listing.findFirst.mockResolvedValue({ id: 'part-1', sellerId: 'seller-1', status: 'ACTIVE' });
  mocks.tx.listing.updateMany.mockResolvedValue({ count: 1 });
  mocks.tx.systemConfig.findUnique.mockResolvedValue({ usdToUzsRate: new Prisma.Decimal('12800') });
  mocks.tx.listing.findUniqueOrThrow.mockResolvedValue({
    id: 'part-1', sellerId: 'seller-1', title: 'Fara', condition: 'ORIGINAL', images: [], currency: 'USD', status: 'SOLD',
    priceUsd: new Prisma.Decimal('12.35'), priceUzs: new Prisma.Decimal('158080'), deliveryAvailable: false,
    seller: { name: 'Seller', region: 'Toshkent', sellerApplications: [] }, compatibleModels: [],
    createdAt: new Date(updatedAt), updatedAt: new Date('2026-11-17T11:00:00.000Z'),
  });
  mocks.index.mockResolvedValue(true);
});
describe('Seller inventory PATCH authorization and consistency', () => {
  it.each([-1, 0.5, 2147483648])('rejects invalid stock %s', async quantity => {
    expect((await PATCH(request({ quantity, updatedAt }), params)).status).toBe(400);
    expect(mocks.tx.listing.updateMany).not.toHaveBeenCalled();
  });
  it('marks depleted inventory sold', async () => {
    expect((await PATCH(request({ quantity: 0, updatedAt }), params)).status).toBe(200);
    expect(mocks.tx.listing.updateMany.mock.calls[0][0].data).toMatchObject({ quantity: 0, status: 'SOLD' });
  });
  it('does not publish a draft when counting stock', async () => {
    mocks.tx.listing.findFirst.mockResolvedValue({ status: 'DRAFT' });
    expect((await PATCH(request({ quantity: 3, updatedAt }), params)).status).toBe(200);
    expect(mocks.tx.listing.updateMany.mock.calls[0][0].data).toEqual({ quantity: 3 });
  });
  it('rejects guests before reading inventory', async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await PATCH(request({ status: 'SOLD', updatedAt }), params)).status).toBe(401);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it('checks the current database role, not just a cached session claim', async () => {
    mocks.user.mockResolvedValue({ role: 'BUYER' });
    expect((await PATCH(request({ status: 'SOLD', updatedAt }), params)).status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it('scopes reads and writes to the signed in seller', async () => {
    mocks.tx.listing.findFirst.mockResolvedValue(null);
    expect((await PATCH(request({ status: 'SOLD', updatedAt }), params)).status).toBe(404);
    expect(mocks.tx.listing.findFirst).toHaveBeenCalledWith({ where: { id: 'part-1', sellerId: 'seller-1' } });
    expect(mocks.tx.listing.updateMany).not.toHaveBeenCalled();
  });
  it('does not reactivate a listing rejected by moderation', async () => {
    mocks.tx.listing.findFirst.mockResolvedValue({ status: 'REJECTED' });
    expect((await PATCH(request({ status: 'ACTIVE', updatedAt }), params)).status).toBe(409);
    expect(mocks.index).not.toHaveBeenCalled();
  });
  it.each([null, '0', '-1', 'NaN', 'Infinity'])('returns 503 before writing or indexing when the rate is %s', async rate => {
    mocks.tx.systemConfig.findUnique.mockResolvedValue(rate === null ? null : { usdToUzsRate: new Prisma.Decimal(rate) });
    const response = await PATCH(request({ price: 100_000, currency: 'UZS', updatedAt }), params);

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'RATE_UNAVAILABLE' });
    expect(mocks.tx.listing.updateMany).not.toHaveBeenCalled();
    expect(mocks.index).not.toHaveBeenCalled();
  });
  it('rejects a stale edit without indexing an uncommitted value', async () => {
    mocks.tx.listing.updateMany.mockResolvedValue({ count: 0 });
    expect((await PATCH(request({ price: 25, currency: 'USD', updatedAt }), params)).status).toBe(409);
    expect(mocks.tx.listing.updateMany.mock.calls[0][0].where).toEqual({ id: 'part-1', sellerId: 'seller-1', updatedAt: new Date(updatedAt), status: { in: ['ACTIVE', 'SOLD'] } });
    expect(mocks.index).not.toHaveBeenCalled();
  });
  it('persists both prices and reindexes sold status', async () => {
    const response = await PATCH(request({ price: 12.35, currency: 'USD', status: 'SOLD', updatedAt }), params);
    expect(response.status).toBe(200);
    const data = mocks.tx.listing.updateMany.mock.calls[0][0].data;
    expect(data.priceUzs.toString()).toBe('158080');
    expect(data.priceUsd.toString()).toBe('12.35');
    expect(data.status).toBe('SOLD');
    expect(mocks.index.mock.calls[0][0].status).toBe('SOLD');
    expect((await response.json()).listing.updatedAt).not.toBe(updatedAt);
  });

  it('activates a DRAFT listing when assigning carModelIds and setting status to ACTIVE', async () => {
    mocks.tx.listing.findFirst.mockResolvedValue({ id: 'part-1', sellerId: 'seller-1', status: 'DRAFT' });
    (mocks.tx as any).carModel = { findMany: vi.fn().mockResolvedValue([{ id: 'model-cobalt' }]) };
    (mocks.tx as any).listingCarModel = {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(1),
    };

    const response = await PATCH(
      request({ carModelIds: ['model-cobalt'], status: 'ACTIVE', updatedAt }),
      params
    );
    expect(response.status).toBe(200);
    expect(mocks.tx.listing.updateMany.mock.calls[0][0].data.status).toBe('ACTIVE');
    expect((mocks.tx as any).listingCarModel.createMany).toHaveBeenCalledWith({
      data: [{ listingId: 'part-1', carModelId: 'model-cobalt' }],
    });
    expect(mocks.index).toHaveBeenCalled();
  });
});
