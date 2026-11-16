import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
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
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
    }

    const effectiveConfig = config || {
      freeListingLimit: 20,
      adminCardNumber: '8600 0000 0000 0000',
      adminCardName: 'AvtoPoisk Rasmiy Admin',
    };

    // Combine topUps and transactions for display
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
      adminCardNumber: effectiveConfig.adminCardNumber,
      adminCardName: effectiveConfig.adminCardName,
      transactions: transactionItems,
    });
  } catch (error) {
    console.error('Fetch seller wallet error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

