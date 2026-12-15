import Redis from 'ioredis';
import { checkMemoryRateLimit } from '@/lib/bot-protection';

let redisInstance: Redis | null = null;

export function getRedisClient(): Redis | null {
  if (process.env.NEXT_PHASE === 'phase-production-build') return null;

  if (!redisInstance) {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
      redisInstance = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        commandTimeout: 1500,
        enableOfflineQueue: false,
      });

      redisInstance.on('error', () => {
        // Suppress unhandled error events in offline/test environments
      });
    } catch {
      redisInstance = null;
    }
  }

  return redisInstance;
}

/**
 * Atomic fixed-window rate limiter using Redis with automatic in-memory fallback
 * so rate limiting stays active even if Redis restarts or times out under burst load.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const client = getRedisClient();
  if (!client) {
    const fallback = checkMemoryRateLimit(`rlfallback:${key}`, maxRequests, windowSeconds);
    return { allowed: fallback.allowed, remaining: fallback.remaining };
  }

  try {
    if (client.status === 'wait') {
      await client.connect().catch(() => {});
    }
    if (client.status !== 'ready') {
      const fallback = checkMemoryRateLimit(`rlfallback:${key}`, maxRequests, windowSeconds);
      return { allowed: fallback.allowed, remaining: fallback.remaining };
    }

    const tx = client.multi();
    tx.incr(key);
    tx.ttl(key);
    const results = await tx.exec();
    const current = Number(results?.[0]?.[1] ?? 0);
    const ttl = Number(results?.[1]?.[1] ?? -1);

    if (!Number.isFinite(current) || current <= 0) {
      const fallback = checkMemoryRateLimit(`rlfallback:${key}`, maxRequests, windowSeconds);
      return { allowed: fallback.allowed, remaining: fallback.remaining };
    }

    if (current === 1 || ttl === -1) {
      await client.expire(key, windowSeconds).catch(() => {});
    }

    const allowed = current <= maxRequests;
    const remaining = Math.max(0, maxRequests - current);
    return { allowed, remaining };
  } catch {
    const fallback = checkMemoryRateLimit(`rlfallback:${key}`, maxRequests, windowSeconds);
    return { allowed: fallback.allowed, remaining: fallback.remaining };
  }
}
