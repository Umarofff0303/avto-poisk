import Redis from 'ioredis';

let redisInstance: Redis | null = null;

export function getRedisClient(): Redis | null {
  if (process.env.NEXT_PHASE === 'phase-production-build') return null;

  if (!redisInstance) {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
      redisInstance = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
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
 * Atomic sliding or fixed-window rate limiter using Redis
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const client = getRedisClient();
  if (!client) {
    // If Redis is not available, allow by default
    return { allowed: true, remaining: maxRequests };
  }

  try {
    if (client.status === 'wait') {
      await client.connect().catch(() => {});
    }

    const current = await client.incr(key);
    if (current === 1) {
      await client.expire(key, windowSeconds);
    }

    const allowed = current <= maxRequests;
    const remaining = Math.max(0, maxRequests - current);

    return { allowed, remaining };
  } catch {
    return { allowed: true, remaining: maxRequests };
  }
}
