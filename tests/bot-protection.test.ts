import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { isScraperUserAgent, checkMemoryRateLimit } from '@/lib/bot-protection';
import { middleware } from '@/middleware';

describe('Anti-DDoS & Web Scraping Protection System', () => {
  describe('isScraperUserAgent', () => {
    it('should flag automated Python scrapers (requests, urllib, aiohttp)', () => {
      expect(isScraperUserAgent('python-requests/2.31.0')).toBe(true);
      expect(isScraperUserAgent('Python-urllib/3.10')).toBe(true);
      expect(isScraperUserAgent('aiohttp/3.8.5')).toBe(true);
    });

    it('should flag CLI tools and headless scrapers (curl, wget, Scrapy, Puppeteer)', () => {
      expect(isScraperUserAgent('curl/7.88.1')).toBe(true);
      expect(isScraperUserAgent('Wget/1.21.3')).toBe(true);
      expect(isScraperUserAgent('Scrapy/2.11.0 (+https://scrapy.org)')).toBe(true);
      expect(isScraperUserAgent('Mozilla/5.0 HeadlessChrome/118.0.0.0 Safari/537.36')).toBe(true);
      expect(isScraperUserAgent('PostmanRuntime/7.32.3')).toBe(true);
    });

    it('should flag empty or missing user agents', () => {
      expect(isScraperUserAgent('')).toBe(true);
      expect(isScraperUserAgent(null)).toBe(true);
      expect(isScraperUserAgent('   ')).toBe(true);
    });

    it('should ALLOW legitimate human browsers', () => {
      const chromeBrowser =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
      const safariIos =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1';
      const firefox =
        'Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/119.0';

      expect(isScraperUserAgent(chromeBrowser)).toBe(false);
      expect(isScraperUserAgent(safariIos)).toBe(false);
      expect(isScraperUserAgent(firefox)).toBe(false);
    });

    it('should ALLOW legitimate search engine bots for SEO', () => {
      expect(
        isScraperUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
      ).toBe(false);
      expect(
        isScraperUserAgent('Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)')
      ).toBe(false);
      expect(
        isScraperUserAgent('TelegramBot (like TwitterBot)')
      ).toBe(false);
    });
  });

  describe('checkMemoryRateLimit (L7 DDoS Burst Protection)', () => {
    it('should allow requests within the threshold', () => {
      const testKey = 'test-ip-allowed-' + Date.now();
      const res1 = checkMemoryRateLimit(testKey, 5, 60);
      expect(res1.allowed).toBe(true);
      expect(res1.remaining).toBe(4);

      const res2 = checkMemoryRateLimit(testKey, 5, 60);
      expect(res2.allowed).toBe(true);
      expect(res2.remaining).toBe(3);
    });

    it('should block requests exceeding the threshold', () => {
      const testKey = 'test-ip-blocked-' + Date.now();
      // Exhaust 3 tokens
      checkMemoryRateLimit(testKey, 3, 60);
      checkMemoryRateLimit(testKey, 3, 60);
      checkMemoryRateLimit(testKey, 3, 60);

      // 4th request must be blocked
      const blocked = checkMemoryRateLimit(testKey, 3, 60);
      expect(blocked.allowed).toBe(false);
      expect(blocked.remaining).toBe(0);
      expect(blocked.resetInSeconds).toBeGreaterThan(0);
    });
  });

  describe('Visual QA anti-scraper exception', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('allows headless Playwright QA with x-visual-qa header on loopback outside production', async () => {
      vi.stubEnv('NODE_ENV', 'test');
      const req = new NextRequest('http://127.0.0.1:3000/api/search?limit=6', {
        headers: {
          'user-agent': 'Mozilla/5.0 HeadlessChrome/120.0.0.0 Safari/537.36',
          'x-visual-qa': '1',
        },
      });
      const res = await middleware(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('x-middleware-next')).toBe('1');
    });

    it('still blocks headless requests with x-visual-qa header in production or off-loopback hosts', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      const prodReq = new NextRequest('http://127.0.0.1:3000/api/search?limit=6', {
        headers: {
          'user-agent': 'Mozilla/5.0 HeadlessChrome/120.0.0.0 Safari/537.36',
          'x-visual-qa': '1',
        },
      });
      const prodRes = await middleware(prodReq);
      expect(prodRes.status).toBe(403);

      vi.stubEnv('NODE_ENV', 'test');
      const remoteReq = new NextRequest('https://avtopoisk.uz/api/search?limit=6', {
        headers: {
          'user-agent': 'Mozilla/5.0 HeadlessChrome/120.0.0.0 Safari/537.36',
          'x-visual-qa': '1',
        },
      });
      const remoteRes = await middleware(remoteReq);
      expect(remoteRes.status).toBe(403);
    });
  });
});
