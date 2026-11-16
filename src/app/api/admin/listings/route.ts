import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const items = await prisma.listing.findMany({
      take: 50,
      orderBy: { createdAt: 'desc' },
      include: {
        seller: { select: { name: true } },
      },
    });

    const listings = items.map((l) => ({
      id: l.id,
      title: l.title,
      priceUzs: Number(l.priceUzs),
      priceUsd: Number(l.priceUsd),
      status: l.status,
      sellerName: l.seller.name || 'Sotuvchi',
      createdAt: l.createdAt.toISOString(),
    }));

    return NextResponse.json({ listings });
  } catch (error) {
    console.error('Admin listings fetch error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

