import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    if (session.user.role !== 'SELLER' && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan.' }, { status: 403 });
    }
    const userId = session.user.id;

    const [user, config, topUps, transactions] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
      prisma.topUpRequest.findMany({
        where: { sellerId: userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.walletTransaction.findMany({
        where: { userId, OR: [{ topUpRequestId: null }, { type: { not: 'TOP_UP' } }] },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
    }

    const effectiveConfig = config || {
      freeListingLimit: 20,
      adminCardNumber: '',
      adminCardName: 'AvtoPoisk Rasmiy Admin',
    };

    const digits = effectiveConfig.adminCardNumber.replace(/\s/g, '');
    const configured = /^\d{16}$/.test(digits) && !['8600000000000000', '8600123456789012', '0000000000000000'].includes(digits);
    const transactionItems = topUps.map((t) => ({
      id: t.id,
      amount: Number(t.amount),
      type: 'TOP_UP',
      status: t.status,
      receiptImage: t.receiptImage,
      createdAt: t.createdAt.toISOString(),
      adminNotes: t.adminNotes,
    }));

    return NextResponse.json({
      walletBalance: Number(user.walletBalance),
      freeQuotaUsed: user.freeQuotaUsed,
      freeListingLimit: effectiveConfig.freeListingLimit,
      adminCardNumber: configured ? digits.replace(/(.{4})(?=.)/g, '$1 ') : '',
      chargeMode: config?.chargeMode ?? 'FREE',
      fixedFeeAmount: Number(config?.fixedFeeAmount ?? 0),
      percentageRate: Number(config?.percentageRate ?? 0),
      adminCardName: effectiveConfig.adminCardName,
      transactions: [...transactionItems, ...transactions.map(item => ({
        id: item.id, type: item.type, status: item.status, amount: Number(item.amount),
        createdAt: item.createdAt.toISOString(), adminNotes: item.type === 'ADMIN_ADJUSTMENT' ? item.description?.split(' (Admin:')[0] : null,
      }))].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20),
    });
  } catch (error) {
    console.error('Fetch seller wallet error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

