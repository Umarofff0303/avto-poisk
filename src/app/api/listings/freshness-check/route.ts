import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { getRedisClient } from '@/lib/redis';
import { sendSellerListingFreshnessPrompt } from '@/lib/telegram-bot';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FRESHNESS_THROTTLE_SECONDS = 6 * 24 * 60 * 60;

export async function GET(req: NextRequest) {
  return handleFreshnessCheck(req);
}

export async function POST(req: NextRequest) {
  return handleFreshnessCheck(req);
}

async function handleFreshnessCheck(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.get('authorization')?.replace('Bearer ', '');
    const cronHeader = req.headers.get('x-cron-secret');
    const isCronAuthorized = Boolean(cronSecret && (cronHeader === cronSecret || authHeader === cronSecret));

    if (!isCronAuthorized) {
      const session = await auth().catch(() => null);
      const isAdmin = session?.user?.role === 'ADMIN';
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Ruxsat berilmagan: faqat admin yoki cron xizmati chaqira oladi.' },
          { status: 403 }
        );
      }
    }

    const cutoffDate = new Date(Date.now() - SEVEN_DAYS_MS);
    const staleListings = await prisma.listing.findMany({
      where: {
        status: 'ACTIVE',
        updatedAt: { lte: cutoffDate },
        seller: {
          role: { in: ['SELLER', 'ADMIN'] },
          telegramId: { not: null },
        },
      },
      include: {
        seller: {
          select: { id: true, telegramId: true, storeName: true, name: true },
        },
      },
      orderBy: { updatedAt: 'asc' },
      take: 50,
    });

    const redis = getRedisClient();
    let sentCount = 0;
    let skippedCount = 0;

    for (const listing of staleListings) {
      if (!listing.seller.telegramId) continue;

      const throttleKey = `tg:freshness:${listing.id}`;
      if (redis) {
        try {
          if (redis.status === 'wait') await redis.connect().catch(() => {});
          const alreadySent = await redis.get(throttleKey);
          if (alreadySent) {
            skippedCount += 1;
            continue;
          }
        } catch {
          // Proceed when Redis is unavailable.
        }
      }

      const delivered = await sendSellerListingFreshnessPrompt({
        sellerTelegramId: listing.seller.telegramId.toString(),
        listingId: listing.id,
        title: listing.title,
        priceUzs: Number(listing.priceUzs),
        quantity: listing.quantity,
        updatedAt: listing.updatedAt,
      });

      if (delivered) {
        sentCount += 1;
        if (redis) {
          try {
            await redis.set(throttleKey, '1', 'EX', FRESHNESS_THROTTLE_SECONDS);
          } catch {}
        }
      }
    }

    return NextResponse.json({
      success: true,
      checked: staleListings.length,
      sent: sentCount,
      skipped: skippedCount,
    });
  } catch (error) {
    console.error('Listing freshness check error:', error);
    return NextResponse.json({ error: 'E’lonlar dolzarbligini tekshirishda xatolik' }, { status: 500 });
  }
}
