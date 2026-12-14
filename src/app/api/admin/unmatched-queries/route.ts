import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getRedisClient } from '@/lib/redis';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Faqat administratorlar uchun' }, { status: 403 });
    }

    const redis = getRedisClient();
    if (!redis) {
      return NextResponse.json({
        available: false,
        totalUnmatchedCount: 0,
        uniqueQueriesCount: 0,
        topQueries: [],
      });
    }

    // Read up to 1000 logged unmatched queries
    const rawList = await redis.lrange('avtopoisk:unmatched_queries', 0, 999).catch(() => []);

    const countMap = new Map<string, { count: number; lastSearched: number }>();

    for (const itemStr of rawList) {
      try {
        const parsed = JSON.parse(itemStr);
        const q = String(parsed.q || '').trim();
        if (!q) continue;

        const time = Number(parsed.time) || Date.now();
        const existing = countMap.get(q.toLowerCase());
        if (existing) {
          existing.count += 1;
          if (time > existing.lastSearched) existing.lastSearched = time;
        } else {
          countMap.set(q.toLowerCase(), { count: 1, lastSearched: time });
        }
      } catch {}
    }

    const aggregated = Array.from(countMap.entries())
      .map(([query, data]) => ({
        query,
        count: data.count,
        lastSearched: new Date(data.lastSearched).toISOString(),
      }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      available: true,
      totalUnmatchedCount: rawList.length,
      uniqueQueriesCount: aggregated.length,
      topQueries: aggregated.slice(0, 50),
    });
  } catch (error) {
    console.error('Fetch unmatched queries error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}
