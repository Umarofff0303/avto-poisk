import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { calculateBillingStatus } from '@/lib/billing';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'unauthorized', message: 'Avtorizatsiyadan o‘ting' },
        { status: 401 }
      );
    }

    const [config, user] = await Promise.all([
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
      prisma.user.findUnique({ where: { id: session.user.id } }),
    ]);

    if (!user) {
      return NextResponse.json(
        { error: 'not_found', message: 'Foydalanuvchi topilmadi' },
        { status: 404 }
      );
    }

    const systemConfig = {
      chargeMode: (config?.chargeMode as any) || 'FREE',
      freeListingLimit: config?.freeListingLimit ?? 20,
      fixedFeeAmount: Number(config?.fixedFeeAmount ?? 5000),
      percentageRate: Number(config?.percentageRate ?? 2.0),
      usdToUzsRate: Number(config?.usdToUzsRate ?? 12800),
    };

    const userState = {
      walletBalance: Number(user.walletBalance || 0),
      freeQuotaUsed: user.freeQuotaUsed || 0,
    };

    const billingInfo = calculateBillingStatus(systemConfig, userState);
    return NextResponse.json(billingInfo);
  } catch (error) {
    console.error('Error fetching billing status:', error);
    return NextResponse.json(
      { error: 'server_error', message: 'Server xatosi' },
      { status: 500 }
    );
  }
}
