import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adjustStock, inventoryPage } from '@/lib/telegram-inventory';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  listing: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn(), findUniqueOrThrow: vi.fn() },
  index: vi.fn(),
}));
vi.mock('@/lib/prisma', () => ({ prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } }));
vi.mock('@/lib/meilisearch', () => ({ indexListing: db.index }));
vi.mock('@/lib/listing-data', () => ({ listingInclude: {}, serializeListing: (row: unknown) => row }));

const updatedAt = new Date('2026-12-15T12:00:00Z');
const version = updatedAt.getTime().toString(36);
const id = 'c'.repeat(25);

describe('Telegram seller stock', () => {
  beforeEach(() => vi.resetAllMocks());

  it('blocks unlinked users and buyers', async () => {
    db.user.findUnique.mockResolvedValue({ role: 'BUYER' });
    expect(await inventoryPage(8, 0, 'https://example.com')).toBeNull();
    expect(db.listing.findMany).not.toHaveBeenCalled();
  });

  it('uses versioned buttons, pagination and no decrement for unknown counts', async () => {
    db.user.findUnique.mockResolvedValue({ role: 'SELLER', id: 's' });
    db.listing.findMany.mockResolvedValue(Array(6).fill({ id, title: 'Fara', quantity: null, updatedAt }));
    const view = await inventoryPage(8, 0, 'https://example.com');
    const keys = JSON.stringify(view?.keyboard);
    expect(keys).toContain('stock:inc:0:' + version + ':' + id);
    expect(keys).not.toContain('stock:dec');
    expect(keys).toContain('stock:1');
    expect(view?.text).toContain('Belgilanmagan');
  });

  it.each([[1, -1, 0, 'SOLD'], [0, 1, 1, 'ACTIVE'], [null, 1, 1, 'ACTIVE']] as const)(
    'updates %s by %s and reindexes', async (count, delta, quantity, status) => {
      db.listing.findFirst.mockResolvedValue({ quantity: count, status: count === 0 ? 'SOLD' : 'ACTIVE' });
      db.listing.updateMany.mockResolvedValue({ count: 1 });
      db.listing.findUniqueOrThrow.mockResolvedValue({ id, quantity, status });
      expect(await adjustStock(8, id, version, delta)).toBe(true);
      expect(db.listing.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ id, updatedAt, seller: { telegramId: BigInt(8), role: 'SELLER' } }),
        data: { quantity, status },
      });
      expect(db.index).toHaveBeenCalledWith({ id, quantity, status });
    });

  it('rejects stale writes and leaves drafts untouched', async () => {
    db.listing.findFirst.mockResolvedValueOnce({ status: 'DRAFT', quantity: 1 }).mockResolvedValueOnce({ status: 'ACTIVE', quantity: 1 });
    expect(await adjustStock(8, id, version, 1)).toBe(false);
    expect(db.listing.updateMany).not.toHaveBeenCalled();
    db.listing.updateMany.mockResolvedValue({ count: 0 });
    expect(await adjustStock(8, id, version, 1)).toBe(false);
    expect(db.index).not.toHaveBeenCalled();
  });
});
