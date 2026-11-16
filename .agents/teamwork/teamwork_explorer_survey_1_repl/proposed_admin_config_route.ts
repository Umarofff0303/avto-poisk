import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    let config = await prisma.systemConfig.findUnique({
      where: { id: 'singleton' },
    });

    if (!config) {
      config = await prisma.systemConfig.create({
        data: {
          id: 'singleton',
          chargeMode: 'FREE',
          freeListingLimit: 20,
          fixedFeeAmount: 5000,
          percentageRate: 2.0,
          usdToUzsRate: 12800,
          manualOverride: false,
          adminCardNumber: '8600 0000 0000 0000',
          adminCardName: 'AvtoPoisk Rasmiy Admin',
        },
      });
    }

    return NextResponse.json({
      chargeMode: config.chargeMode,
      freeListingLimit: config.freeListingLimit,
      fixedFeeAmount: Number(config.fixedFeeAmount),
      percentageRate: Number(config.percentageRate),
      usdToUzsRate: Number(config.usdToUzsRate),
      manualOverride: config.manualOverride,
      adminCardNumber: config.adminCardNumber,
      adminCardName: config.adminCardName,
    });
  } catch (error) {
    console.error('Admin config fetch error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const body = await req.json();
    const {
      chargeMode,
      freeListingLimit,
      fixedFeeAmount,
      percentageRate,
      usdToUzsRate,
      manualOverride,
      adminCardNumber,
      adminCardName,
    } = body;

    const updated = await prisma.systemConfig.upsert({
      where: { id: 'singleton' },
      update: {
        chargeMode: chargeMode || undefined,
        freeListingLimit: typeof freeListingLimit === 'number' ? freeListingLimit : undefined,
        fixedFeeAmount: fixedFeeAmount !== undefined ? parseFloat(fixedFeeAmount) : undefined,
        percentageRate: percentageRate !== undefined ? parseFloat(percentageRate) : undefined,
        usdToUzsRate: usdToUzsRate !== undefined ? parseFloat(usdToUzsRate) : undefined,
        manualOverride: typeof manualOverride === 'boolean' ? manualOverride : undefined,
        adminCardNumber: adminCardNumber || undefined,
        adminCardName: adminCardName || undefined,
        rateUpdatedAt: new Date(),
      },
      create: {
        id: 'singleton',
        chargeMode: chargeMode || 'FREE',
        freeListingLimit: freeListingLimit || 20,
        fixedFeeAmount: fixedFeeAmount || 5000,
        percentageRate: percentageRate || 2.0,
        usdToUzsRate: usdToUzsRate || 12800,
        manualOverride: manualOverride || false,
        adminCardNumber: adminCardNumber || '8600 0000 0000 0000',
        adminCardName: adminCardName || 'AvtoPoisk Rasmiy Admin',
      },
    });

    return NextResponse.json({ success: true, config: updated });
  } catch (error) {
    console.error('Admin config save error:', error);
    return NextResponse.json({ error: 'Sozlamalarni saqlashda xatolik' }, { status: 500 });
  }
}

