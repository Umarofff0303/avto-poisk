import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { fetchCbuUsdRate, recalculateActiveListingPrices } from '@/lib/currency';

export async function GET(req: NextRequest) {
  return handleSync(req);
}

export async function POST(req: NextRequest) {
  return handleSync(req);
}

async function handleSync(req: NextRequest) {
  try {
    // 1. Fetch current SystemConfig
    let config = await prisma.systemConfig.findUnique({
      where: { id: 'singleton' },
    });

    if (!config) {
      config = await prisma.systemConfig.create({
        data: {
          id: 'singleton',
          usdToUzsRate: 12800.0,
          manualOverride: false,
        },
      });
    }

    let effectiveRate = Number(config.usdToUzsRate);
    let source = 'MANUAL_OVERRIDE';

    // 2. Fetch from CBU if manual override is not enabled
    if (!config.manualOverride) {
      effectiveRate = await fetchCbuUsdRate();
      source = 'CBU_LIVE_API';

      // Update rate in SystemConfig
      await prisma.systemConfig.update({
        where: { id: 'singleton' },
        data: {
          usdToUzsRate: effectiveRate,
          rateUpdatedAt: new Date(),
        },
      });
    }

    // 3. Run bulk SQL price recalculation across active listings
    const { updatedCount } = await recalculateActiveListingPrices(effectiveRate);

    return NextResponse.json({
      success: true,
      rate: effectiveRate,
      source,
      manualOverride: config.manualOverride,
      updatedListings: updatedCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Currency sync error:', error);
    return NextResponse.json(
      { error: 'Valyuta kursini yangilashda xatolik yuz berdi' },
      { status: 500 }
    );
  }
}

