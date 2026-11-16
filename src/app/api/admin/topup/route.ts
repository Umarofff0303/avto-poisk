import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const requests = await prisma.topUpRequest.findMany({
      where: { status: 'PENDING' },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            phone: true,
            walletBalance: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const pendingTopUps = requests.map((item) => ({
      id: item.id,
      amount: Number(item.amount),
      receiptImage: item.receiptImage,
      createdAt: item.createdAt.toISOString(),
      seller: {
        id: item.seller.id,
        name: item.seller.name || 'Sotuvchi',
        phone: item.seller.phone || '--',
        walletBalance: Number(item.seller.walletBalance),
      },
    }));

    return NextResponse.json({ pendingTopUps });
  } catch (error) {
    console.error('Admin topup fetch error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

