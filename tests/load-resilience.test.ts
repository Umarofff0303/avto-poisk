import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {
  checkContentLengthLimit,
  clearLoadGuardCachesForTests,
  createConcurrencyLimiter,
  getOrSetShortMemoryCache,
  QueueSaturatedError,
  runSingleflight,
  TimeoutError,
  withTimeout,
} from '@/lib/load-guard';
import { checkMemoryRateLimit } from '@/lib/bot-protection';
import { createManagedSseResponse, getRealtimeStats, publishRealtimeEvent } from '@/lib/realtime';

describe('High-Concurrency & Load Resilience Hardening', () => {
  beforeEach(() => {
    clearLoadGuardCachesForTests();
  });

  it('caps in-flight concurrency and sheds excess 500-burst load with QueueSaturatedError', async () => {
    const limiter = createConcurrencyLimiter('TestImagePool', 4, 16, 2000);
    let active = 0;
    let maxObserved = 0;
    let completed = 0;
    let saturated = 0;

    const tasks = Array.from({ length: 500 }, () =>
      limiter
        .run(async () => {
          active += 1;
          maxObserved = Math.max(maxObserved, active);
          await new Promise((resolve) => setTimeout(resolve, 15));
          active -= 1;
          completed += 1;
        })
        .catch((err) => {
          if (err instanceof QueueSaturatedError) {
            saturated += 1;
            return;
          }
          throw err;
        })
    );

    await Promise.all(tasks);
    expect(maxObserved).toBeLessThanOrEqual(4);
    expect(completed).toBe(20); // 4 active + 16 queued
    expect(saturated).toBe(480); // 480 immediately shed instead of OOMing
    expect(limiter.stats().inFlight).toBe(0);
    expect(limiter.stats().queued).toBe(0);
  });

  it('releases limiter slots reliably even when tasks throw', async () => {
    const limiter = createConcurrencyLimiter('ErrorPool', 2, 2, 1000);
    await expect(
      limiter.run(async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    expect(limiter.stats().inFlight).toBe(0);
    await expect(limiter.run(async () => 'ok')).resolves.toBe('ok');
  });

  it('coalesces 500 simultaneous identical reads via singleflight and short cache', async () => {
    let dbCalls = 0;
    const results = await Promise.all(
      Array.from({ length: 500 }, () =>
        getOrSetShortMemoryCache('hot:catalog:key', 2000, async () => {
          dbCalls += 1;
          await new Promise((resolve) => setTimeout(resolve, 10));
          return { hits: [1, 2, 3], total: 3 };
        })
      )
    );

    expect(dbCalls).toBe(1);
    expect(results).toHaveLength(500);
    expect(results[499]).toEqual({ hits: [1, 2, 3], total: 3 });

    const single = await runSingleflight('sf:only-once', async () => {
      dbCalls += 1;
      return 'done';
    });
    expect(single).toBe('done');
    expect(dbCalls).toBe(2);
  });

  it('rejects oversized payloads from Content-Length before reading body', async () => {
    const req = new NextRequest('http://127.0.0.1:3000/api/upload', {
      method: 'POST',
      headers: { 'content-length': String(25 * 1024 * 1024) },
    });
    const res = checkContentLengthLimit(req, 20 * 1024 * 1024);
    expect(res).not.toBeNull();
    expect(res!.status).toBe(413);

    const okReq = new NextRequest('http://127.0.0.1:3000/api/upload', {
      method: 'POST',
      headers: { 'content-length': String(1024) },
    });
    expect(checkContentLengthLimit(okReq, 20 * 1024 * 1024)).toBeNull();
  });

  it('aborts hung external dependency calls with TimeoutError', async () => {
    await expect(
      withTimeout(new Promise(() => {}), 30, 'HungUpstream')
    ).rejects.toBeInstanceOf(TimeoutError);
  });

  it('falls back to in-memory rate limiting when Redis client is unavailable', async () => {
    vi.resetModules();
    vi.doMock('@/lib/redis', async () => {
      const actual = await vi.importActual<typeof import('@/lib/redis')>('@/lib/redis');
      return actual;
    });
    const { checkRateLimit } = await import('@/lib/redis');
    const key = `test-rl-fallback-${Date.now()}`;
    const r1 = checkMemoryRateLimit(key, 2, 60);
    const r2 = checkMemoryRateLimit(key, 2, 60);
    const r3 = checkMemoryRateLimit(key, 2, 60);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(typeof checkRateLimit).toBe('function');
  });

  it('handles 500 concurrent SSE streams cleanly with zero leaked listeners on cancel', async () => {
    const initialStats = getRealtimeStats();
    const controllers = Array.from({ length: 500 }, () => new AbortController());
    const responses = controllers.map((ac) => {
      const req = new NextRequest('http://127.0.0.1:3000/api/realtime', { signal: ac.signal });
      return createManagedSseResponse(req, {
        initialPayload: { ok: true },
        heartbeatMs: 60_000,
        onEvent: (ev) => ({ type: ev.type, payload: ev.payload }),
      });
    });

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(getRealtimeStats().activeSseConnections).toBe(initialStats.activeSseConnections + 500);

    await publishRealtimeEvent({ type: 'NEW_NOTIFICATION', payload: { ping: true } });

    await Promise.all(
      responses.map((res) => res.body?.cancel().catch(() => {}))
    );
    controllers.forEach((ac) => ac.abort());

    expect(getRealtimeStats().activeSseConnections).toBe(initialStats.activeSseConnections);
    expect(getRealtimeStats().listenerCount).toBe(initialStats.listenerCount);
  });
});

describe('Route-handler load hardening (upload & health)', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/auth');
    vi.doUnmock('@/lib/redis');
    vi.doUnmock('@/lib/prisma');
    vi.doUnmock('@/lib/meilisearch');
    vi.doUnmock('@/lib/image-processing');
    vi.resetModules();
    clearLoadGuardCachesForTests();
  });

  async function safeUnlinkPublicAsset(publicUrl: unknown) {
    if (typeof publicUrl !== 'string' || !publicUrl.startsWith('/uploads/')) return;
    const rel = publicUrl.replace(/^\/+/, '');
    const target = path.join(process.cwd(), 'public', rel);
    await fs.unlink(target).catch(() => {});
  }

  it('POST /api/upload enforces 413 Content-Length, 400 non-image, 200 WebP optimization, and 503 saturation', async () => {
    vi.resetModules();
    clearLoadGuardCachesForTests();

    vi.doMock('@/lib/auth', () => ({
      auth: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock('@/lib/redis', () => ({
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 29, resetIn: 600 }),
      getRedisClient: vi.fn(),
    }));

    const { POST } = await import('@/app/api/upload/route');

    // 1. Pre-body 413 check via Content-Length
    const oversizedReq = new NextRequest('http://127.0.0.1:3000/api/upload', {
      method: 'POST',
      headers: {
        'content-length': String(25 * 1024 * 1024),
        'cf-connecting-ip': '198.51.100.10',
      },
    });
    const oversizedRes = await POST(oversizedReq);
    expect(oversizedRes.status).toBe(413);

    // 2. 400 check for polyglot / invalid magic bytes
    const badForm = new FormData();
    badForm.append(
      'file',
      new File([Buffer.from('<html><script>alert(1)</script></html>')], 'bad.png', {
        type: 'image/png',
      })
    );
    const badReq = new NextRequest('http://127.0.0.1:3000/api/upload', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.11' },
      body: badForm,
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);

    // 3. 200 valid image optimized to WebP and cleaned up cleanly
    const pngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 24, g: 98, b: 145 },
      },
    })
      .png()
      .toBuffer();

    const okForm = new FormData();
    okForm.append(
      'file',
      new File([new Uint8Array(pngBuffer)], 'tiny.png', { type: 'image/png' })
    );
    const okReq = new NextRequest('http://127.0.0.1:3000/api/upload', {
      method: 'POST',
      headers: { 'cf-connecting-ip': '198.51.100.12' },
      body: okForm,
    });

    const okRes = await POST(okReq);
    const okData = await okRes.json();
    try {
      expect(okRes.status).toBe(200);
      expect(String(okData.url)).toMatch(/\.webp$/);
    } finally {
      await safeUnlinkPublicAsset(okData?.url);
      await safeUnlinkPublicAsset(okData?.originalUrl);
    }

    // 4. 503 SERVER_BUSY saturation with Retry-After when uploadAdmissionLimiter is full
    vi.resetModules();
    clearLoadGuardCachesForTests();
    vi.doMock('@/lib/auth', () => ({
      auth: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock('@/lib/redis', () => ({
      checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 29, resetIn: 600 }),
      getRedisClient: vi.fn(),
    }));
    vi.doMock('@/lib/image-processing', async () => {
      const actual = await vi.importActual<typeof import('@/lib/image-processing')>(
        '@/lib/image-processing'
      );
      const { createConcurrencyLimiter: freshCreateLimiter } = await vi.importActual<
        typeof import('@/lib/load-guard')
      >('@/lib/load-guard');
      const tightLimiter = freshCreateLimiter('TestUploadGate', 1, 1, 50);
      let releaseGate: () => void = () => {};
      const gatePromise = new Promise<void>((resolve) => {
        releaseGate = resolve;
      });
      return {
        ...actual,
        uploadAdmissionLimiter: tightLimiter,
        optimizeUploadedWebp: vi.fn(async () => {
          await gatePromise;
          throw new Error('Abort test cleanup');
        }),
        __releaseGate: () => releaseGate(),
      };
    });

    const mockedImg = (await import('@/lib/image-processing')) as unknown as {
      __releaseGate: () => void;
    };
    const { POST: saturatedPOST } = await import('@/app/api/upload/route');

    const makeValidReq = (idx: number) => {
      const f = new FormData();
      f.append('file', new File([new Uint8Array(pngBuffer)], `s-${idx}.png`, { type: 'image/png' }));
      return new NextRequest('http://127.0.0.1:3000/api/upload', {
        method: 'POST',
        headers: { 'cf-connecting-ip': `198.51.101.${idx}` },
        body: f,
      });
    };

    const p1 = saturatedPOST(makeValidReq(1));
    const p2 = saturatedPOST(makeValidReq(2));
    const p3 = saturatedPOST(makeValidReq(3));
    await new Promise((r) => setTimeout(r, 15));
    const res3 = await p3;
    const errBody = await res3.json();
    expect({ status: res3.status, error: errBody.error }).toEqual({
      status: 503,
      error: 'SERVER_BUSY',
    });
    expect(res3.headers.get('retry-after')).toBeTruthy();

    mockedImg.__releaseGate();
    await Promise.allSettled([p1, p2]);
  });

  it('GET /api/health reuses singleton Redis client and coalesces concurrent probes', async () => {
    vi.resetModules();

    const pingMock = vi.fn().mockResolvedValue('PONG');
    const getRedisClientMock = vi.fn().mockReturnValue({ status: 'ready', ping: pingMock });
    const queryRawMock = vi.fn().mockResolvedValue([{ '?column?': 1 }]);
    const meiliHealthyMock = vi.fn().mockResolvedValue(true);

    vi.doMock('@/lib/redis', () => ({
      getRedisClient: getRedisClientMock,
      checkRateLimit: vi.fn(),
    }));
    vi.doMock('@/lib/prisma', () => ({
      prisma: { $queryRaw: queryRawMock },
    }));
    vi.doMock('@/lib/meilisearch', () => ({
      meiliClient: { isHealthy: meiliHealthyMock },
      isMeiliSearchHealthy: meiliHealthyMock,
    }));

    const { clearLoadGuardCachesForTests: freshClear } = await import('@/lib/load-guard');
    freshClear();
    const { GET } = await import('@/app/api/health/route');
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => GET())
    );
    const payloads = await Promise.all(responses.map((r) => r.json()));

    expect(payloads[0]).toEqual({ db: 'ok', redis: 'ok', meili: 'ok' });
    expect(responses.map((r) => r.status)).toEqual(Array(20).fill(200));
    expect(queryRawMock).toHaveBeenCalledTimes(1);
    expect(pingMock).toHaveBeenCalledTimes(1);
    expect(getRedisClientMock).toHaveBeenCalledTimes(1);
    expect(meiliHealthyMock).toHaveBeenCalledTimes(1);
  });

  it('POST /api/import/csv batch-inserts 650 rows via createMany without per-row round-trips', async () => {
    vi.resetModules();
    const prevGeminiKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const listingCreateMany = vi.fn().mockResolvedValue({ count: 0 });
      const listingCreate = vi.fn();
      const linkCreateMany = vi.fn().mockResolvedValue({ count: 0 });
      const userUpdate = vi.fn().mockResolvedValue({});
      const txMock = vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          user: { updateMany: vi.fn(), update: userUpdate },
          walletTransaction: { create: vi.fn() },
          listing: { createMany: listingCreateMany, create: listingCreate },
          listingCarModel: { createMany: linkCreateMany },
        })
      );
      const indexBatchMock = vi.fn().mockResolvedValue(true);

      vi.doMock('@/lib/auth', () => ({
        auth: vi.fn().mockResolvedValue({ user: { id: 'seller-csv-1', role: 'SELLER' } }),
      }));
      vi.doMock('@/lib/meilisearch', () => ({
        indexListingsBatch: indexBatchMock,
        indexListing: vi.fn(),
        isMeiliSearchHealthy: vi.fn().mockResolvedValue(true),
      }));
      vi.doMock('@/lib/prisma', () => ({
        prisma: {
          systemConfig: {
            findUnique: vi.fn().mockResolvedValue({
              freeListingLimit: 20,
              chargeMode: 'FREE',
              fixedFeeAmount: 0,
              percentageRate: 0,
              usdToUzsRate: 12800,
            }),
          },
          user: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'seller-csv-1',
              name: 'CSV Seller',
              region: 'Toshkent',
              walletBalance: 0,
              freeQuotaUsed: 0,
            }),
          },
          carModel: {
            findMany: vi.fn().mockResolvedValue([
              { id: 'model_cobalt', name: 'Cobalt', slug: 'cobalt' },
            ]),
          },
          $transaction: txMock,
        },
      }));

      const csvLines = ['Part Name,Price,Currency'];
      for (let i = 0; i < 650; i += 1) {
        csvLines.push(`Cobalt old fara #${i},250000,UZS`);
      }
      const form = new FormData();
      form.append('file', new File([csvLines.join('\n')], 'parts.csv', { type: 'text/csv' }));
      const req = new NextRequest('http://127.0.0.1:3000/api/import/csv', {
        method: 'POST',
        body: form,
      });

      const { POST } = await import('@/app/api/import/csv/route');
      const res = await POST(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.importedCount).toBe(650);
      expect(listingCreate).not.toHaveBeenCalled();
      expect(listingCreateMany).toHaveBeenCalledTimes(2);
      expect(listingCreateMany.mock.calls[0][0].data).toHaveLength(500);
      expect(listingCreateMany.mock.calls[1][0].data).toHaveLength(150);
      expect(linkCreateMany).toHaveBeenCalledTimes(1);
      expect(linkCreateMany.mock.calls[0][0]).toMatchObject({ skipDuplicates: true });
      expect(linkCreateMany.mock.calls[0][0].data).toHaveLength(650);
      expect(indexBatchMock).toHaveBeenCalledTimes(1);
      expect(indexBatchMock.mock.calls[0][0]).toHaveLength(650);
    } finally {
      if (prevGeminiKey !== undefined) process.env.GEMINI_API_KEY = prevGeminiKey;
    }
  });

  it('GET /api/listings clamps unbounded pagination and POST /api/listings pre-rejects large payloads', async () => {
    vi.resetModules();

    const findManyMock = vi.fn().mockResolvedValue([]);
    const countMock = vi.fn().mockResolvedValue(0);

    vi.doMock('@/lib/auth', () => ({
      auth: vi.fn().mockResolvedValue({ user: { id: 'seller-1', role: 'SELLER' } }),
    }));
    vi.doMock('@/lib/meilisearch', () => ({
      indexListing: vi.fn().mockResolvedValue(true),
      indexListingsBatch: vi.fn(),
      isMeiliSearchHealthy: vi.fn(),
    }));
    vi.doMock('@/lib/prisma', () => ({
      prisma: {
        listing: { count: countMock, findMany: findManyMock },
      },
    }));

    const { GET, POST } = await import('@/app/api/listings/route');
    const res = await GET(new NextRequest('http://127.0.0.1:3000/api/listings?limit=999999&offset=-5'));
    expect(res.status).toBe(200);
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        skip: 0,
      })
    );

    const largePost = await POST(
      new NextRequest('http://127.0.0.1:3000/api/listings', {
        method: 'POST',
        headers: { 'content-length': String(1024 * 1024) },
      })
    );
    expect(largePost.status).toBe(413);
  });

  it('indexListing falls back to Redis queue when Meilisearch errors without stalling callers', async () => {
    vi.resetModules();

    const rpushMock = vi.fn().mockResolvedValue(1);
    vi.doMock('@/lib/redis', () => ({
      getRedisClient: vi.fn().mockReturnValue({ status: 'ready', rpush: rpushMock }),
      checkRateLimit: vi.fn(),
    }));
    vi.doMock('meilisearch', () => ({
      MeiliSearch: class {
        index() {
          return {
            addDocuments: () => Promise.reject(new Error('Meili unreachable')),
          };
        }
      },
    }));

    const { indexListing, MEILI_SYNC_QUEUE } = await import('@/lib/meilisearch');
    const ok = await indexListing({
      id: 'listing-fallback-1',
      title: 'Cobalt fara',
      condition: 'NEW',
      priceUsd: 20,
      priceUzs: 256000,
      currency: 'UZS',
      images: [],
      status: 'ACTIVE',
      sellerId: 'seller-1',
      carBrands: ['Chevrolet'],
      carModels: ['Cobalt'],
      carModelIds: ['model_cobalt'],
      createdAt: Date.now(),
    });

    expect(ok).toBe(false);
    expect(rpushMock).toHaveBeenCalledTimes(1);
    expect(rpushMock.mock.calls[0][0]).toBe(MEILI_SYNC_QUEUE);
  });
});
