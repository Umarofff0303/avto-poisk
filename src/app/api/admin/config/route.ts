import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const AdminConfigSchema = z.object({
  chargeMode: z.enum(['FREE', 'FIXED_FEE', 'PERCENTAGE']).optional(),
  freeListingLimit: z.number().int().min(0).optional(),
  fixedFeeAmount: z.union([z.number(), z.string()]).optional(),
  percentageRate: z.union([z.number(), z.string()]).optional(),
  usdToUzsRate: z.union([z.number(), z.string()]).optional(),
  manualOverride: z.boolean().optional(),
  adminCardNumber: z.string().optional(),
  adminCardName: z.string().optional(),
});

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

    const body = await req.json().catch(() => null);
    const parsed = AdminConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Sozlamalar ma’lumotlari noto‘g‘ri kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      chargeMode,
      freeListingLimit,
      fixedFeeAmount,
      percentageRate,
      usdToUzsRate,
      manualOverride,
      adminCardNumber,
      adminCardName,
    } = parsed.data;

    const updated = await prisma.systemConfig.upsert({
      where: { id: 'singleton' },
      update: {
        chargeMode: chargeMode || undefined,
        freeListingLimit: typeof freeListingLimit === 'number' ? freeListingLimit : undefined,
        fixedFeeAmount: fixedFeeAmount !== undefined ? parseFloat(String(fixedFeeAmount)) : undefined,
        percentageRate: percentageRate !== undefined ? parseFloat(String(percentageRate)) : undefined,
        usdToUzsRate: usdToUzsRate !== undefined ? parseFloat(String(usdToUzsRate)) : undefined,
        manualOverride: typeof manualOverride === 'boolean' ? manualOverride : undefined,
        adminCardNumber: adminCardNumber || undefined,
        adminCardName: adminCardName || undefined,
        rateUpdatedAt: new Date(),
      },
      create: {
        id: 'singleton',
        chargeMode: chargeMode || 'FREE',
        freeListingLimit: freeListingLimit || 20,
        fixedFeeAmount: fixedFeeAmount !== undefined ? parseFloat(String(fixedFeeAmount)) : 5000,
        percentageRate: percentageRate !== undefined ? parseFloat(String(percentageRate)) : 2.0,
        usdToUzsRate: usdToUzsRate !== undefined ? parseFloat(String(usdToUzsRate)) : 12800,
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

