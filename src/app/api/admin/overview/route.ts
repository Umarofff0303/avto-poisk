import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
  }

  try {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [
      listingCount,
      activeListingCount,
      sellerCount,
      buyerCount,
      pendingApplications,
      topUps,
      monthlyFees,
      recentListings,
    ] = await Promise.all([
      prisma.listing.count(),
      prisma.listing.count({ where: { status: 'ACTIVE' } }),
      prisma.user.count({ where: { role: 'SELLER' } }),
      prisma.user.count({ where: { role: 'BUYER' } }),
      prisma.sellerApplication.count({ where: { status: 'PENDING' } }),
      prisma.topUpRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.walletTransaction.aggregate({
        where: { type: 'LISTING_FEE', status: 'COMPLETED', createdAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.listing.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          priceUzs: true,
          createdAt: true,
          seller: { select: { name: true, storeName: true, region: true } },
        },
      }),
    ]);

    const topUpCounts = Object.fromEntries(topUps.map(({ status, _count }) => [status, _count._all]));

    return NextResponse.json({
      listings: { total: listingCount, active: activeListingCount },
      sellers: sellerCount,
      buyers: buyerCount,
      applicationsPending: pendingApplications,
      payments: {
        pending: topUpCounts.PENDING || 0,
        approved: topUpCounts.APPROVED || 0,
        rejected: topUpCounts.REJECTED || 0,
      },
      listingFeesThisMonthUzs: Number(monthlyFees._sum.amount || 0),
      recentListings: recentListings.map((listing) => ({
        id: listing.id,
        title: listing.title,
        seller: listing.seller.storeName || listing.seller.name || 'Sotuvchi',
        region: listing.seller.region,
        priceUzs: Number(listing.priceUzs),
        createdAt: listing.createdAt.toISOString(),
      })),
      listingModerationAvailable: false,
      adminActivityAvailable: false,
    });
  } catch (error) {
    console.error('Admin overview load error:', error);
    return NextResponse.json({ error: 'Boshqaruv ma’lumotlarini yuklashda xatolik' }, { status: 500 });
  }
}
