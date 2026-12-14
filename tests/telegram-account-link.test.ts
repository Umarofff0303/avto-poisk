import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildTelegramLinkUrl,
  createTelegramLinkToken,
  hashTelegramLinkToken,
  redeemTelegramLinkToken,
} from '@/lib/telegram-account-link';
import { DELETE, POST } from '@/app/api/user/telegram-link/route';

const mocks = vi.hoisted(() => {
  const transaction = {
    telegramLinkToken: {
      findUnique: vi.fn(),
      deleteMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  const prisma = {
    telegramLinkToken: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };
  return { auth: vi.fn(), checkRateLimit: vi.fn(), prisma, transaction };
});

vi.mock('@/lib/auth', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }));
vi.mock('@/lib/redis', () => ({ checkRateLimit: mocks.checkRateLimit }));

describe('Telegram account linking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('TELEGRAM_BOT_USERNAME', 'avtopoisk_test_bot');
    mocks.auth.mockResolvedValue({ user: { id: 'seller-account' } });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 4 });
    mocks.prisma.$transaction.mockImplementation(async (operation: unknown) => {
      if (typeof operation === 'function') {
        return operation(mocks.transaction);
      }
      if (Array.isArray(operation)) return Promise.all(operation);
      return undefined;
    });
  });

  it('creates a short-lived token and a bot deep link without storing the raw token', async () => {
    const now = new Date('2026-12-14T10:00:00.000Z');
    const generated = createTelegramLinkToken(now);
    expect(generated.token).toMatch(/^[a-f0-9]{48}$/);
    expect(generated.tokenHash).toBe(hashTelegramLinkToken(generated.token));
    expect(generated.expiresAt.getTime() - now.getTime()).toBe(10 * 60 * 1000);

    const response = await POST();
    const body = await response.json() as { telegramLinkUrl: string; expiresAt: string };
    const url = new URL(body.telegramLinkUrl);
    const payload = url.searchParams.get('start');

    expect(response.status).toBe(200);
    expect(url.hostname).toBe('t.me');
    expect(url.pathname).toBe('/avtopoisk_test_bot');
    expect(payload).toMatch(/^link_[a-f0-9]{48}$/);
    expect(mocks.prisma.telegramLinkToken.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'seller-account' },
      create: expect.objectContaining({
        userId: 'seller-account',
        tokenHash: hashTelegramLinkToken(payload!.slice('link_'.length)),
      }),
    }));
    expect(JSON.stringify(mocks.prisma.telegramLinkToken.upsert.mock.calls)).not.toContain(payload!.slice('link_'.length));
  });

  it('requires an authenticated web account before creating a link', async () => {
    mocks.auth.mockResolvedValue(null);
    const response = await POST();
    expect(response.status).toBe(401);
    expect(mocks.prisma.telegramLinkToken.upsert).not.toHaveBeenCalled();
  });

  it('disconnects only the signed-in profile', async () => {
    mocks.prisma.user.findUnique.mockResolvedValue({ id: 'seller-account', telegramId: 987654321n });
    mocks.prisma.telegramLinkToken.deleteMany.mockResolvedValue({ count: 1 });
    mocks.prisma.user.update.mockResolvedValue({ id: 'seller-account' });

    const response = await DELETE();
    expect(response.status).toBe(200);
    expect(mocks.prisma.telegramLinkToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'seller-account' } });
    expect(mocks.prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'seller-account' },
      data: { telegramId: null, telegramUsername: null, telegramPhotoUrl: null },
    });
  });

  it('rejects malformed Telegram bot usernames', () => {
    expect(() => buildTelegramLinkUrl('bad/name', 'a'.repeat(48))).toThrow('Telegram bot nomi sozlanmagan');
  });

  it('redeems a valid token once and preserves the existing role', async () => {
    const token = 'a'.repeat(48);
    const linkedUser = {
      id: 'seller-account',
      role: 'SELLER' as const,
      name: 'Seller',
      storeName: 'Parts Store',
      marketAddress: null,
      region: null,
      walletBalance: 100,
    };
    mocks.transaction.telegramLinkToken.findUnique
      .mockResolvedValueOnce({
        id: 'link-1',
        userId: 'seller-account',
        expiresAt: new Date(Date.now() + 60_000),
        user: linkedUser,
      })
      .mockResolvedValueOnce(null);
    mocks.transaction.user.findUnique.mockResolvedValue(null);
    mocks.transaction.telegramLinkToken.deleteMany.mockResolvedValue({ count: 1 });
    mocks.transaction.user.update.mockResolvedValue(linkedUser);

    const result = await redeemTelegramLinkToken(token, 987654321, 'seller_tg');

    expect(result).toEqual({ status: 'linked', user: linkedUser });
    expect(mocks.transaction.telegramLinkToken.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashTelegramLinkToken(token) },
      select: expect.any(Object),
    });
    expect(mocks.transaction.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'seller-account' },
      data: { telegramId: 987654321n, telegramUsername: 'seller_tg' },
    }));
    expect((await redeemTelegramLinkToken(token, 987654321)).status).toBe('expired');
  });

  it('rejects expired or already-claimed links and another profile already using Telegram', async () => {
    const token = 'b'.repeat(48);
    mocks.transaction.telegramLinkToken.findUnique.mockResolvedValue({
      id: 'link-2',
      userId: 'seller-account',
      expiresAt: new Date(Date.now() - 1000),
      user: { id: 'seller-account' },
    });
    const expired = await redeemTelegramLinkToken(token, 987654321);
    expect(expired.status).toBe('expired');

    mocks.transaction.telegramLinkToken.findUnique.mockResolvedValue({
      id: 'link-3',
      userId: 'seller-account',
      expiresAt: new Date(Date.now() + 60_000),
      user: { id: 'seller-account' },
    });
    mocks.transaction.user.findUnique.mockResolvedValue({ id: 'another-account' });
    const existing = await redeemTelegramLinkToken(token, 987654321);
    expect(existing.status).toBe('already_linked');
    expect(mocks.transaction.telegramLinkToken.deleteMany).toHaveBeenCalledTimes(1);
  });
});
