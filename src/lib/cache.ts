import { getRedisClient } from '@/lib/redis';

/**
 * Universal Redis Cache-Aside Pattern
 * Retrieves cached data by key. If missing or expired, executes the fetcher,
 * saves to Redis with the specified TTL (seconds), and returns the fresh data.
 * If Redis is unavailable, gracefully falls back to executing the fetcher directly.
 */
export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const redis = getRedisClient();

  if (redis) {
    try {
      if (redis.status !== 'ready' && redis.status !== 'connecting') {
        await redis.connect().catch(() => {});
      }

      const cached = await redis.get(key);
      if (cached) {
        try {
          return JSON.parse(cached) as T;
        } catch {
          // If JSON parsing fails, fall through to fetcher
        }
      }
    } catch (redisError) {
      console.warn(`[Cache Warning] Failed to read key "${key}":`, redisError);
    }
  }

  // Cache miss or Redis unavailable: fetch fresh data
  const freshData = await fetcher();

  if (redis && freshData !== undefined && freshData !== null) {
    try {
      if (redis.status !== 'ready' && redis.status !== 'connecting') {
        await redis.connect().catch(() => {});
      }
      await redis.set(key, JSON.stringify(freshData), 'EX', ttlSeconds).catch(() => {});
    } catch (setErr) {
      console.warn(`[Cache Warning] Failed to write key "${key}":`, setErr);
    }
  }

  return freshData;
}

/**
 * Invalidate a cached key or pattern
 */
export async function invalidateCache(key: string): Promise<void> {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(key).catch(() => {});
    } catch {}
  }
}
