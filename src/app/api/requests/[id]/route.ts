import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';
import { verifyGuestToken } from '@/lib/guest-token';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 1. Anti-scraping rate limiting per IP
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const rateCheck = await checkRateLimit(`ratelimit:request_detail:${clientIp}`, 60, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Juda ko‘p so‘rov yuborildi. Iltimos, keyinroq urinib ko‘ring' },
        { status: 429 }
      );
    }

    const { id } = await params;

    const session = await auth().catch(() => null);
    const currentUser = session?.user;

    const partRequest = await prisma.partRequest.findUnique({
      where: { id },
      include: {
        carModel: {
          include: { brand: true },
        },
        offers: {
          include: {
            seller: {
              select: {
                id: true,
                name: true,
                phone: true,
                telegramUsername: true,
                region: true,
                storeName: true,
                marketAddress: true,
                isVerified: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!partRequest) {
      return NextResponse.json({ error: 'So‘rov topilmadi' }, { status: 404 });
    }

    const guestToken =
      req.cookies?.get?.('guestToken')?.value ||
      req.headers?.get?.('cookie')?.match(/(?:^|;\s*)guestToken=([^;]+)/)?.[1];
    const isGuestOwner = !partRequest.buyerId && verifyGuestToken(guestToken, partRequest.id);
    const isOwner = Boolean((currentUser?.id && partRequest.buyerId === currentUser.id) || isGuestOwner);
    const isAdmin = (currentUser as any)?.role === 'ADMIN';
    const isSeller = (currentUser as any)?.role === 'SELLER';
    const canViewBuyerPhone = Boolean(isOwner || (currentUser && (isAdmin || isSeller)));

    return NextResponse.json({
      id: partRequest.id,
      partName: partRequest.partName,
      carBrand: partRequest.carModel?.brand?.name || 'Noma‘lum',
      carModel: partRequest.carModel?.name || partRequest.carModelName || 'Noma‘lum',
      year: partRequest.year,
      vinCode: partRequest.vinCode,
      condition: partRequest.condition,
      region: partRequest.region,
      description: partRequest.description,
      status: partRequest.status,
      createdAt: partRequest.createdAt,
      isOwner,
      isAdmin,
      buyerPhone: canViewBuyerPhone ? partRequest.buyerPhone : null,
      offers: partRequest.offers.map((offer) => ({
        id: offer.id,
        priceUzs: Number(offer.priceUzs),
        priceUsd: Number(offer.priceUsd),
        condition: offer.condition,
        comment: offer.comment,
        deliveryDays: offer.deliveryDays,
        isAccepted: offer.isAccepted,
        sellerName: offer.seller.name,
        storeName: offer.seller.storeName,
        marketAddress: offer.seller.marketAddress,
        isVerified: offer.seller.isVerified,
        sellerPhone: (isOwner || isAdmin || (currentUser?.id === offer.sellerId) || isSeller) ? offer.seller.phone : null,
        sellerTelegram: offer.seller.telegramUsername,
        sellerRegion: offer.seller.region,
        createdAt: offer.createdAt,
      })),
    });
  } catch (error) {
    console.error('Fetch part request error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

