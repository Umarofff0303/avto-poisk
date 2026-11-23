import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { checkMemoryRateLimit, isScraperUserAgent } from '@/lib/bot-protection';
import { isAllowedAuthHost } from '@/lib/auth-host';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/auth') && process.env.AUTH_TRUST_HOST === 'true') {
    const configuredOrigins = [process.env.AUTH_URL, process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL, process.env.NEXTAUTH_URL];
    if (!isAllowedAuthHost(req.headers, configuredOrigins)) {
      return NextResponse.json({ error: 'UNTRUSTED_HOST' }, { status: 400 });
    }
  }
  const userAgent = req.headers.get('user-agent') || '';
  const forwardedFor = req.headers.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';

  // 1. L7 DDoS & Flood Rate Limiting (In-Memory Token Bucket)
  // Sensitive API routes: max 80 requests per minute
  // General website navigation: max 160 requests per minute
  const isApiRoute = pathname.startsWith('/api');
  const isHealthCheck = pathname === '/api/health';
  const isWebhook = pathname.startsWith('/api/telegram');

  if (isApiRoute && !isHealthCheck && !isWebhook) {
    const apiRateLimit = checkMemoryRateLimit(`rl:api:${clientIp}`, 80, 60);
    if (!apiRateLimit.allowed) {
      return new NextResponse(
        JSON.stringify({
          error: 'Juda ko‘p so‘rov yuborildi (DDoS himoyasi). Iltimos, 1 daqiqa kuting.',
          retryAfter: apiRateLimit.resetInSeconds,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(apiRateLimit.resetInSeconds),
            'X-RateLimit-Limit': '80',
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }

    // 2. Anti-Web Scraping: Block automated data harvesting bots on data endpoints
    const cronSecret = process.env.CRON_SECRET;
    const cronHeader = req.headers.get('x-cron-secret') || req.headers.get('authorization')?.replace('Bearer ', '');
    const isCronAuthorized = Boolean(cronSecret && cronHeader === cronSecret);

    const isDataEndpoint =
      !isCronAuthorized &&
      pathname !== '/api/search/sync-queue' &&
      (pathname === '/api/search' || pathname.startsWith('/api/listings'));
    if (isDataEndpoint && isScraperUserAgent(userAgent)) {
      return new NextResponse(
        JSON.stringify({
          error: 'Avtomatlashtirilgan bot yoki web scraper vositalari orqali ma’lumotlarni ko‘chirish taqiqlangan.',
          code: 'SCRAPER_BLOCKED',
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json',
            'X-Robots-Tag': 'noindex, nofollow, noarchive',
          },
        }
      );
    }
  }

  // 3. Authenticate panel requests here; server layouts authorize the current
  // database role. A JWT role can predate a seller approval or admin role change.
  const isPanelRoute = ['/admin', '/seller'].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
  if (isPanelRoute) {
    // Match Auth.js cookie selection, including HTTPS terminated at a proxy.
    const configuredUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
    const protocol = configuredUrl
      ? new URL(configuredUrl).protocol
      : req.headers.get('x-forwarded-proto') || req.nextUrl.protocol;
    const token = await getToken({
      req,
      secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
      secureCookie: protocol.replace(/:$/, '') === 'https',
    });

    if (!token?.id) {
      const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
      const loginUrl = new URL(isAdminRoute ? '/admin-login' : '/login', req.nextUrl.origin);
      if (!isAdminRoute) loginUrl.searchParams.set('callbackUrl', pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();

  // Add Anti-Scraping headers on API responses
  if (isApiRoute) {
    response.headers.set('X-Robots-Tag', 'noindex, noarchive, nosnippet');
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all requests except static assets and images
     */
    '/((?!_next/static|_next/image|favicon.ico|images|uploads).*)',
  ],
};
