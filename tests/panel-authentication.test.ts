import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { encode } from 'next-auth/jwt';
import { middleware } from '@/middleware';

vi.mock('@/lib/bot-protection', () => ({
  checkMemoryRateLimit: () => ({ allowed: true }),
  isScraperUserAgent: () => false,
}));

const secret = 'panel-authentication-test-secret-only';

beforeEach(() => {
  vi.stubEnv('AUTH_SECRET', secret);
  vi.stubEnv('AUTH_URL', '');
  vi.stubEnv('NEXTAUTH_URL', '');
  vi.stubEnv('AUTH_TRUST_HOST', 'false');
});

afterEach(() => vi.unstubAllEnvs());

async function signedRequest(url: string, secure: boolean, role = 'ADMIN', headers = {}) {
  const cookieName = `${secure ? '__Secure-' : ''}authjs.session-token`;
  const token = await encode({ token: { id: 'test-user', role }, secret, salt: cookieName });
  return new NextRequest(url, { headers: { cookie: `${cookieName}=${token}`, ...headers } });
}

describe('panel session authentication', () => {
  it.each(['/admin', '/seller/listings'])('accepts a real HTTPS session on %s', async (path) => {
    const response = await middleware(await signedRequest(`https://avtopoisk.example${path}`, true));
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('accepts the unprefixed local development cookie', async () => {
    const response = await middleware(await signedRequest('http://localhost:3000/admin', false));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('matches Auth.js HTTPS cookies behind a proxy with a canonical AUTH_URL', async () => {
    vi.stubEnv('AUTH_URL', 'https://avtopoisk.example');
    const response = await middleware(await signedRequest('http://localhost:3000/admin', true));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('matches the forwarded protocol when no canonical URL is configured', async () => {
    const response = await middleware(await signedRequest('http://localhost:3000/admin', true, 'ADMIN', {
      'x-forwarded-proto': 'https',
    }));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it.each(['/admin', '/seller/listings'])('leaves current role authorization to the server guard on %s', async (path) => {
    // A newly promoted user can still have BUYER in their old JWT.
    const response = await middleware(await signedRequest(`http://localhost:3000${path}`, false, 'BUYER'));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('allows an authenticated buyer to apply for seller access', async () => {
    const response = await middleware(await signedRequest('http://localhost:3000/seller/register', false, 'BUYER'));
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it.each([
    { path: '/admin', expectedLogin: '/admin-login', cookie: undefined },
    { path: '/admin', expectedLogin: '/admin-login', cookie: '__Secure-authjs.session-token=invalid' },
    { path: '/seller/listings?status=DRAFT', expectedLogin: '/login', cookie: undefined },
    { path: '/seller/listings?status=DRAFT', expectedLogin: '/login', cookie: '__Secure-authjs.session-token=invalid' },
  ])('redirects unauthenticated panel route $path to $expectedLogin', async ({ path, expectedLogin, cookie }) => {
    const response = await middleware(new NextRequest(`https://avtopoisk.example${path}`, {
      headers: cookie ? { cookie } : {},
    }));
    const destination = new URL(response.headers.get('location')!);
    expect(destination.pathname).toBe(expectedLogin);
    expect(destination.searchParams.get('callbackUrl')).toBe(path.includes('?') ? path : null);
  });
});
