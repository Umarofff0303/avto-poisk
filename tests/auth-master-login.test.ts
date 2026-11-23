import { afterEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';

const harness = vi.hoisted(() => ({ options: null as any, findUnique: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn(), create: vi.fn() }));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: harness.findUnique, create: harness.create },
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

afterEach(() => vi.clearAllMocks());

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
    harness.findUnique.mockResolvedValue({ role: 'SELLER' });
    const session = { user: { name: 'Seller' } };
    const result = await harness.options.callbacks.session({ session, token: { id: 'user-1', role: 'ADMIN' } });
    expect(result.user.role).toBe('SELLER');
    expect(harness.findUnique).toHaveBeenCalledWith({ where: { id: 'user-1' }, select: { role: true, email: true } });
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
});
