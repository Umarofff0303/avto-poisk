import { NextRequest, NextResponse } from 'next/server';
import { getRedisClient } from '@/lib/redis';

/**
 * Honeypot Trap for Malicious Web Scrapers
 * Legitimate human users and search engines (which respect robots.txt) never hit this URL.
 * Only aggressive, rogue scraping bots crawl this trap.
 */
export async function GET(req: NextRequest) {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
  const userAgent = req.headers.get('user-agent') || 'Unknown';

  console.warn(`[Security Alert] Rogue scraper trapped: IP=${clientIp}, UA=${userAgent}`);

  // Flag and blacklist the rogue scraper IP in Redis for 24 hours (86400 seconds)
  const redis = getRedisClient();
  if (redis) {
    await redis.set(`blacklist:scraper:${clientIp}`, 'trapped', 'EX', 86400).catch(() => {});
  }

  return NextResponse.json(
    {
      error: 'Rogue scraping activity detected. Your IP has been recorded and throttled.',
      code: 'SCRAPER_TRAPPED',
    },
    { status: 403 }
  );
}
