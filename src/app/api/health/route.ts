import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { meiliClient } from '@/lib/meilisearch';
import { getRedisClient } from '@/lib/redis';
import { getOrSetShortMemoryCache, withTimeout } from '@/lib/load-guard';

export const dynamic = 'force-dynamic';

async function checkDependencyHealth() {
  const checkDb = withTimeout(prisma.$queryRaw`SELECT 1`, 1500, 'DB health')
    .then(() => 'ok')
    .catch(() => 'error');

  const checkRedis = (async () => {
    const client = getRedisClient();
    if (!client) return 'error';
    if (client.status === 'wait') {
      await withTimeout(client.connect(), 1000, 'Redis connect').catch(() => {});
    }
    if (client.status !== 'ready') return 'error';
    const pong = await withTimeout(client.ping(), 1000, 'Redis ping');
    return pong === 'PONG' ? 'ok' : 'error';
  })().catch(() => 'error');

  const checkMeili = withTimeout(meiliClient.isHealthy(), 1200, 'Meili health')
    .then((healthy) => (healthy ? 'ok' : 'error'))
    .catch(() => 'error');

  const [db, redis, meili] = await Promise.all([checkDb, checkRedis, checkMeili]);
  return { db, redis, meili };
}

export async function GET() {
  const status = await getOrSetShortMemoryCache('api:health', 2000, checkDependencyHealth);
  const allOk = status.db === 'ok' && status.redis === 'ok' && status.meili === 'ok';
  return NextResponse.json(status, { status: allOk ? 200 : 503 });
}
