import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { getClientIp } from '@/lib/request-ip';
import { isTurnstileConfigured, verifyTurnstileToken } from '@/lib/cloudflare-turnstile';
import { normalizePhone, phonesMatch } from '@/lib/phone';
import {
  buildYandexLocationUrl,
  parseCoordinatesFromInput,
  resolveStoreYandexUrl,
} from '@/lib/geo-map';

describe('Cloudflare IP, Turnstile, Phone Normalization, and Yandex Location Helpers', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('prefers cf-connecting-ip when behind Cloudflare proxy', () => {
    const headers = new Headers({
      'cf-connecting-ip': '198.51.100.42',
      'x-forwarded-for': '203.0.113.10, 10.0.0.1',
      'x-real-ip': '10.0.0.1',
    });
    expect(getClientIp(headers)).toBe('198.51.100.42');
  });

  it('normalizes and matches Uzbekistan phone formats consistently', () => {
    expect(normalizePhone('901234567')).toBe('+998901234567');
    expect(normalizePhone('+998 90 123-45-67')).toBe('+998901234567');
    expect(normalizePhone('998901234567')).toBe('+998901234567');
    expect(normalizePhone('123')).toBeNull();
    expect(phonesMatch('90 123-45-67', '+998901234567')).toBe(true);
    expect(phonesMatch('+998901234567', '+998911234567')).toBe(false);
  });

  it('fails open on Turnstile verification when keys are not configured', async () => {
    vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY', '');
    expect(isTurnstileConfigured()).toBe(false);
    await expect(verifyTurnstileToken({ token: null })).resolves.toEqual({ ok: true });
  });

  it('rejects missing token when Turnstile secret key is configured', async () => {
    vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', 'secret-key');
    vi.stubEnv('NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY', 'site-key');
    expect(isTurnstileConfigured()).toBe(true);
    const result = await verifyTurnstileToken({ token: '' });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Turnstile');
  });

  it('verifies Turnstile token with Cloudflare siteverify API when configured', async () => {
    vi.stubEnv('CLOUDFLARE_TURNSTILE_SECRET_KEY', 'secret-key');
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));

    const result = await verifyTurnstileToken({ token: 'cf-token-123', remoteIp: '198.51.100.1' });
    expect(result).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it('parses Yandex whatshere[point] links and preserves explicit Yandex store URLs', () => {
    const parsed = parseCoordinatesFromInput(
      'https://yandex.uz/maps/?whatshere%5Bpoint%5D=69.2154%2C41.2235&whatshere%5Bzoom%5D=17'
    );
    expect(parsed).toMatchObject({ lat: 41.2235, lng: 69.2154, source: 'yandex_url' });

    const directShare = 'https://yandex.uz/maps/-/CHd2abc';
    expect(
      resolveStoreYandexUrl({
        locationUrl: directShare,
        latitude: 41.2235,
        longitude: 69.2154,
        title: 'Sergeli Detal',
      })
    ).toBe(directShare);

    const fallbackGenerated = buildYandexLocationUrl({
      lat: 41.2235,
      lng: 69.2154,
      title: 'Sergeli Detal',
    });
    expect(
      resolveStoreYandexUrl({
        locationUrl: '41.2235, 69.2154',
        latitude: 41.2235,
        longitude: 69.2154,
        title: 'Sergeli Detal',
      })
    ).toBe(fallbackGenerated);
  });
});

describe('Registration (OTP-free), Phone-based Recovery, and Send-OTP intents', () => {
  const mocks = vi.hoisted(() => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    findOtp: vi.fn(),
    deleteOtp: vi.fn(),
    updateOtp: vi.fn(),
    createOtp: vi.fn(),
    checkRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
    sendMail: vi.fn().mockResolvedValue({ messageId: 'mock-id' }),
  }));

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('EMAIL_SERVER_HOST', 'smtp.gmail.com');
    vi.stubEnv('EMAIL_SERVER_USER', 'noreply@avtopoisk.uz');
    vi.stubEnv('EMAIL_SERVER_PASSWORD', 'app-pass');
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
    vi.doMock('@/lib/redis', () => ({ checkRateLimit: mocks.checkRateLimit }));
    vi.doMock('nodemailer', () => ({
      default: { createTransport: () => ({ sendMail: mocks.sendMail }) },
    }));
    vi.doMock('@/lib/prisma', () => ({
      prisma: {
        user: {
          findUnique: mocks.findUnique,
          findFirst: mocks.findFirst,
          create: mocks.createUser,
          update: mocks.updateUser,
        },
        emailOtpToken: {
          findFirst: mocks.findOtp,
          deleteMany: mocks.deleteOtp,
          update: mocks.updateOtp,
          create: mocks.createOtp,
          delete: mocks.deleteOtp,
        },
      },
    }));
  });

  it('creates an account directly with phone + password without requiring OTP', async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue(null);
    mocks.createUser.mockResolvedValue({
      id: 'buyer-new',
      email: 'alisher@example.uz',
      name: 'Alisher',
      role: 'BUYER',
    });

    const { POST } = await import('@/app/api/auth/register/route');
    const req = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alisher',
        email: 'Alisher@example.uz',
        phone: '90 123 45 67',
        password: 'StrongPassword123',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mocks.createUser).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: 'alisher@example.uz',
        phone: '+998901234567',
        role: 'BUYER',
        passwordHash: expect.stringMatching(/^scrypt\./),
      }),
      select: expect.any(Object),
    });
  });

  it('sends AVTOPOISK recovery code only when email and phone match', async () => {
    mocks.findUnique.mockResolvedValue({
      id: 'u-1',
      email: 'buyer@example.uz',
      name: 'Alisher',
      phone: '+998901234567',
      role: 'BUYER',
    });
    mocks.createOtp.mockResolvedValue({ id: 'otp-1' });

    const { POST } = await import('@/app/api/auth/forgot-password/route');

    const badReq = new NextRequest('http://localhost:3000/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'buyer@example.uz', phone: '+998999999999' }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);
    expect(mocks.sendMail).not.toHaveBeenCalled();

    const goodReq = new NextRequest('http://localhost:3000/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'buyer@example.uz', phone: '901234567' }),
    });
    const goodRes = await POST(goodReq);
    expect(goodRes.status).toBe(200);
    expect(mocks.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: expect.stringContaining('AVTOPOISK'),
        to: 'buyer@example.uz',
      })
    );
  });

  it('resets password when recovery OTP, email, and phone match', async () => {
    const code = '654321';
    mocks.findUnique.mockResolvedValue({
      id: 'u-1',
      phone: '+998901234567',
      role: 'BUYER',
    });
    mocks.findOtp.mockResolvedValue({
      id: 'otp-1',
      email: 'buyer@example.uz',
      otpHash: crypto.createHash('sha256').update(code).digest('hex'),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const { POST } = await import('@/app/api/auth/reset-password/route');
    const req = new NextRequest('http://localhost:3000/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'buyer@example.uz',
        phone: '+998901234567',
        otp: code,
        newPassword: 'NewPassword999!',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: 'u-1' },
      data: expect.objectContaining({
        passwordHash: expect.stringMatching(/^scrypt\./),
      }),
    });
  });

  it('blocks overwriting an existing ADMIN email in /api/auth/register without leaking /admin-login', async () => {
    mocks.findUnique.mockResolvedValue({ id: 'adm-1', role: 'ADMIN', passwordHash: 'scrypt.a.b' });
    const { POST } = await import('@/app/api/auth/register/route');
    const req = new NextRequest('http://localhost:3000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hijack Attempt',
        email: 'admin@example.uz',
        phone: '+998901112233',
        password: 'StrongPassword123',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.redirectTo).toBeUndefined();
    expect(json.alreadyRegistered).toBe(true);
  });
});
