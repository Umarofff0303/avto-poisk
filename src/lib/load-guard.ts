import { NextRequest, NextResponse } from 'next/server';

export class QueueSaturatedError extends Error {
  readonly retryAfterSeconds: number;

  constructor(message = 'Server band. Iltimos, birozdan so‘ng qayta urinib ko‘ring.', retryAfterSeconds = 2) {
    super(message);
    this.name = 'QueueSaturatedError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

export interface ConcurrencyLimiter {
  run: <T>(task: () => Promise<T>) => Promise<T>;
  stats: () => { inFlight: number; queued: number; maxConcurrent: number; maxQueue: number };
}

interface Waiter {
  resolve: () => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Bounded semaphore + queue that sheds excess burst traffic with QueueSaturatedError
 * instead of allowing unbounded memory/CPU buildup under hundreds of concurrent requests.
 */
export function createConcurrencyLimiter(
  name: string,
  maxConcurrent: number,
  maxQueue: number,
  queueTimeoutMs = 8000,
): ConcurrencyLimiter {
  let inFlight = 0;
  const queue: Waiter[] = [];

  const acquire = () =>
    new Promise<void>((resolve, reject) => {
      if (inFlight < maxConcurrent) {
        inFlight += 1;
        resolve();
        return;
      }

      if (queue.length >= maxQueue) {
        reject(new QueueSaturatedError(`${name} navbati to‘ldi. Birozdan so‘ng qayta urinib ko‘ring.`, 2));
        return;
      }

      const waiter: Waiter = {
        resolve: () => {
          clearTimeout(waiter.timer);
          inFlight += 1;
          resolve();
        },
        reject: (err: Error) => {
          clearTimeout(waiter.timer);
          reject(err);
        },
        timer: setTimeout(() => {
          const index = queue.indexOf(waiter);
          if (index !== -1) queue.splice(index, 1);
          reject(new QueueSaturatedError(`${name} kutish vaqti tugadi. Qayta urinib ko‘ring.`, 3));
        }, queueTimeoutMs),
      };
      waiter.timer.unref?.();
      queue.push(waiter);
    });

  const release = () => {
    inFlight = Math.max(0, inFlight - 1);
    const next = queue.shift();
    if (next) next.resolve();
  };

  return {
    async run<T>(task: () => Promise<T>): Promise<T> {
      await acquire();
      try {
        return await task();
      } finally {
        release();
      }
    },
    stats: () => ({ inFlight, queued: queue.length, maxConcurrent, maxQueue }),
  };
}

/** Standard 503 response with Retry-After for saturated heavy operations. */
export function serviceBusyResponse(error: QueueSaturatedError, message?: string) {
  return NextResponse.json(
    {
      error: 'SERVER_BUSY',
      message: message || error.message,
      retryAfter: error.retryAfterSeconds,
    },
    {
      status: 503,
      headers: {
        'Retry-After': String(error.retryAfterSeconds),
        'Cache-Control': 'no-store',
      },
    }
  );
}

/**
 * Rejects oversized requests using Content-Length BEFORE buffering multipart/JSON into memory.
 */
export function checkContentLengthLimit(
  req: Pick<NextRequest, 'headers'>,
  maxBytes: number,
  message = 'So‘rov hajmi ruxsat etilgan chegaradan katta.'
): NextResponse | null {
  const rawLength = req.headers.get('content-length');
  if (!rawLength) return null;
  const contentLength = Number(rawLength);
  if (!Number.isFinite(contentLength) || contentLength < 0) {
    return NextResponse.json({ error: 'INVALID_CONTENT_LENGTH', message: 'Noto‘g‘ri Content-Length sarlavhasi.' }, { status: 400 });
  }
  if (contentLength > maxBytes) {
    return NextResponse.json({ error: 'PAYLOAD_TOO_LARGE', message }, { status: 413 });
  }
  return null;
}

/** Races an async task against a hard timeout, always cleaning up its timer. */
export async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const inFlightRequests = new Map<string, Promise<unknown>>();
const MAX_CACHE_ENTRIES = 500;
const shortCache = new Map<string, { value: unknown; expiresAt: number }>();

/**
 * Coalesces identical concurrent calls (singleflight) so N parallel users execute 1 backend operation.
 */
export async function runSingleflight<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const task = fetcher().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, task);
  return task;
}

/**
 * Bounded process-local micro-cache combined with singleflight coalescing for hot read endpoints.
 */
export async function getOrSetShortMemoryCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const cached = shortCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  return runSingleflight(`cache:${key}`, async () => {
    const again = shortCache.get(key);
    if (again && again.expiresAt > Date.now()) {
      return again.value as T;
    }

    const value = await fetcher();
    if (shortCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = shortCache.keys().next().value;
      if (oldestKey) shortCache.delete(oldestKey);
    }
    shortCache.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  });
}

const ensuredDirs = new Map<string, Promise<void>>();

/** Ensures directory creation runs at most once per path per process. */
export function ensureDirOnce(dirPath: string, createFn: (dir: string) => Promise<unknown>): Promise<void> {
  const existing = ensuredDirs.get(dirPath);
  if (existing) return existing;
  const task = createFn(dirPath)
    .then(() => undefined)
    .catch((err) => {
      ensuredDirs.delete(dirPath);
      throw err;
    });
  ensuredDirs.set(dirPath, task);
  return task;
}

export function clearLoadGuardCachesForTests() {
  shortCache.clear();
  inFlightRequests.clear();
}
