import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();

    const [config, user] = await Promise.all([
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
      session?.user?.id
        ? prisma.user.findUnique({ where: { id: session.user.id } })
        : null,
    ]);

    const billingInfo = {
      freeQuotaUsed: user?.freeQuotaUsed ?? 0,
      freeListingLimit: config?.freeListingLimit ?? 20,
      chargeMode: config?.chargeMode ?? 'FREE',
      fixedFeeAmount: Number(config?.fixedFeeAmount ?? 5000),
      percentageRate: Number(config?.percentageRate ?? 2.0),
      usdToUzsRate: Number(config?.usdToUzsRate ?? 12800),
      walletBalance: Number(user?.walletBalance ?? 0),
    };

    return NextResponse.json(billingInfo);
  } catch (error) {
    console.error('Error fetching billing status:', error);
    // Return fallback defaults so UI doesn't crash on initial setup
    return NextResponse.json({
      freeQuotaUsed: 0,
      freeListingLimit: 20,
      chargeMode: 'FREE',
      fixedFeeAmount: 5000,
      percentageRate: 2.0,
      usdToUzsRate: 12800,
      walletBalance: 0,
    });
  }
}
