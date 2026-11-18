import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { processPendingMeiliSync } from '@/lib/meilisearch';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  return handleSync(req);
}

export async function POST(req: NextRequest) {
  return handleSync(req);
}

async function handleSync(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get('authorization')?.replace('Bearer ', '');
    const cronHeader = req.headers.get('x-cron-secret');
    const isCronAuthorized = Boolean(cronSecret && (cronHeader === cronSecret || authHeader === cronSecret));

    if (!isCronAuthorized) {
      const session = await auth().catch(() => null);
      const isAdmin = (session?.user as any)?.role === 'ADMIN';
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Ruxsat berilmagan: faqat admin yoki CRON_SECRET orqali chaqirilishi mumkin' },
          { status: 403 }
        );
      }
    }

    const { searchParams } = new URL(req.url);
    const batchSize = Math.min(100, Math.max(1, Number(searchParams.get('batch')) || 50));

    const processedCount = await processPendingMeiliSync(batchSize);

    return NextResponse.json({
      success: true,
      processedCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Meilisearch queue sync error:', error);
    return NextResponse.json(
      { error: 'Meilisearch navbatini sinxronlashda xatolik' },
      { status: 500 }
    );
  }
}
