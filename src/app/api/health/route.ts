import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { meiliClient } from '@/lib/meilisearch';
import Redis from 'ioredis';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status: { db: string; redis: string; meili: string } = {
    db: 'error',
    redis: 'error',
    meili: 'error',
  };

  // 1. Check PostgreSQL
  try {
    await prisma.$queryRaw`SELECT 1`;
    status.db = 'ok';
  } catch {
    status.db = 'error';
  }

  // 2. Check Redis
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
    const client = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: true,
    });
    await client.connect();
    const pong = await client.ping();
    if (pong === 'PONG') {
      status.redis = 'ok';
    }
    await client.quit().catch(() => {});
  } catch {
    status.redis = 'error';
  }

  // 3. Check Meilisearch
  try {
    const isHealthy = await meiliClient.isHealthy();
    if (isHealthy) {
      status.meili = 'ok';
    }
  } catch {
    status.meili = 'error';
  }

  const allOk = status.db === 'ok' && status.redis === 'ok' && status.meili === 'ok';

  return NextResponse.json(status, { status: allOk ? 200 : 503 });
}
