import { afterEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';

const harness = vi.hoisted(() => ({ options: null as any, findUnique: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn(), create: vi.fn(), update: vi.fn() }));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: harness.findUnique, create: harness.create, update: harness.update },
    emailOtpToken: { findFirst: harness.findFirst, deleteMany: harness.deleteMany },
  },
}));
vi.mock('@auth/prisma-adapter', () => ({ PrismaAdapter: () => ({}) }));
vi.mock('next-auth', () => ({
  default: (options: any) => { harness.options = options; return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }; },
}));
vi.mock('next-auth/providers/google', () => ({ default: (options: any) => ({ id: 'google', ...options }) }));
vi.mock('next-auth/providers/credentials', () => ({ default: (options: any) => options }));

import '@/lib/auth';

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

function createTelegramInitData(botToken: string, user: { id: number; first_name: string; username: string }): string {
  const params = new URLSearchParams({
    auth_date: Math.floor(Date.now() / 1000).toString(),
    query_id: 'test-query',
    user: JSON.stringify(user),
  });
  const dataCheckString = Array.from(params.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

describe('authentication and authorization hardening', () => {
  it('does not register a passwordless demo login provider', () => {
    expect(harness.options.providers.some((provider: any) => provider.id === 'demo-quick-login')).toBe(false);
  });

  it('rejects fixed OTPs without a matching unexpired database token', async () => {
    harness.findFirst.mockResolvedValue(null);
    const emailProvider = harness.options.providers.find((provider: any) => provider.id === 'email-otp');
    await expect(emailProvider.authorize({ email: 'admin@avtopoisk.uz', otp: '777777' })).rejects.toThrow();
    expect(harness.findFirst).toHaveBeenCalledOnce();
  });

  it('ignores role changes supplied through a client session update', async () => {
    const token = { id: 'user-1', role: 'SELLER' };
    await harness.options.callbacks.jwt({ token, trigger: 'update', session: { role: 'ADMIN' } });
    expect(token.role).toBe('SELLER');
  });

  it('reads the effective session role from the database', async () => {
    harness.findUnique.mockResolvedValue({ role: 'SELLER', name: 'Updated Seller' });
    const session = { user: { name: 'Seller' } };
    const result = await harness.options.callbacks.session({ session, token: { id: 'user-1', role: 'ADMIN' } });
    expect(result.user.role).toBe('SELLER');
    expect(result.user.name).toBe('Updated Seller');
    expect(harness.findUnique).toHaveBeenCalledWith({ where: { id: 'user-1' }, select: { role: true, email: true, name: true } });
  });

  it.each(['ADMIN', 'SELLER'])('preserves the existing %s role after valid email OTP login', async (role) => {
    const otp = '123456';
    harness.findFirst.mockResolvedValue({
      id: 'otp-test', attempts: 0,
      otpHash: crypto.createHash('sha256').update(otp).digest('hex'),
    });
    harness.findUnique.mockResolvedValue({ id: 'user-1', email: 'member@example.test', name: 'Member', role });
    const provider = harness.options.providers.find((provider: any) => provider.id === 'email-otp');
    const result = await provider.authorize({ email: '  Member@example.test  ', otp });
    expect(result.role).toBe(role);
    expect(harness.findUnique).toHaveBeenCalledWith({ where: { email: 'member@example.test' } });
    expect(harness.create).not.toHaveBeenCalled();
  });

  it('creates an unknown email as BUYER, without granting panel access', async () => {
    const otp = '123456';
    harness.findFirst.mockResolvedValue({
      id: 'otp-test', attempts: 0,
      otpHash: crypto.createHash('sha256').update(otp).digest('hex'),
    });
    harness.findUnique.mockResolvedValue(null);
    harness.create.mockResolvedValue({ id: 'new-user', email: 'new@example.test', role: 'BUYER' });
    const provider = harness.options.providers.find((provider: any) => provider.id === 'email-otp');
    const result = await provider.authorize({ email: 'new@example.test', otp });
    expect(result.role).toBe('BUYER');
    expect(harness.create).toHaveBeenCalledWith({ data: expect.objectContaining({ role: 'BUYER' }) });
  });

  it('does not link a seller by a public Telegram username alone', async () => {
    const botToken = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz';
    vi.stubEnv('TELEGRAM_BOT_TOKEN', botToken);
    harness.findUnique.mockResolvedValue(null);
    harness.create.mockResolvedValue({ id: 'new-buyer', email: null, name: 'Telegram User', role: 'BUYER' });
    const provider = harness.options.providers.find((item: any) => item.id === 'telegram-initdata');
    const initData = createTelegramInitData(botToken, { id: 987654321, first_name: 'Telegram User', username: 'seller_store' });

    const result = await provider.authorize({ initData });

    expect(result.role).toBe('BUYER');
    expect(harness.findFirst).not.toHaveBeenCalled();
    expect(harness.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ role: 'BUYER', telegramUsername: 'seller_store' }),
    });
  });

  it.each(['SELLER', 'ADMIN'])('preserves a linked %s role in Telegram Mini App login', async (role) => {
    const botToken = '123456789:ABCdefGHIjklMNOpqrsTUVwxyz';
    vi.stubEnv('TELEGRAM_BOT_TOKEN', botToken);
    const linkedUser = {
      id: 'linked-account', email: 'member@example.test', name: 'Linked member', role,
      telegramPhotoUrl: null, telegramUsername: 'linked_member',
    };
    harness.findUnique.mockResolvedValue(linkedUser);
    harness.update.mockResolvedValue(linkedUser);
    const provider = harness.options.providers.find((item: any) => item.id === 'telegram-initdata');
    const initData = createTelegramInitData(botToken, { id: 987654321, first_name: 'Linked member', username: 'linked_member' });

    const result = await provider.authorize({ initData });

    expect(result.role).toBe(role);
    expect(harness.findUnique).toHaveBeenCalledWith({ where: { telegramId: 987654321n } });
  });
});
