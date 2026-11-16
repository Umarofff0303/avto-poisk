import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { publishRealtimeEvent } from '@/lib/realtime';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const { id: requestId } = await params;
    const sellerId = session.user.id;

    const body = await req.json();
    const { price, currency = 'UZS', condition = 'NEW', comment, deliveryDays } = body;

    const numericPrice = parseFloat(price);
    if (!numericPrice || numericPrice <= 0) {
      return NextResponse.json({ error: 'Narxni to‘g‘ri kiriting' }, { status: 400 });
    }

    // Check request exists and is OPEN
    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
      include: { buyer: true },
    });

    if (!partRequest || partRequest.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'Ushbu so‘rov topilmadi yoki yopilgan' },
        { status: 404 }
      );
    }

    // Fetch exchange rate from SystemConfig
    const config = await prisma.systemConfig.findUnique({ where: { id: 'singleton' } });
    const rate = Number(config?.usdToUzsRate || 12800);

    let priceUsd: number;
    let priceUzs: number;

    if (currency === 'USD') {
      priceUsd = numericPrice;
      priceUzs = Math.round(numericPrice * rate);
    } else {
      priceUzs = numericPrice;
      priceUsd = Math.round((numericPrice / rate) * 100) / 100;
    }

    // Create RequestOffer
    const offer = await prisma.requestOffer.create({
      data: {
        partRequestId: requestId,
        sellerId,
        priceUsd,
        priceUzs,
        condition,
        comment: comment || null,
        deliveryDays: deliveryDays ? parseInt(deliveryDays, 10) : 0,
      },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            phone: true,
            telegramUsername: true,
            region: true,
          },
        },
      },
    });

    // Broadcast SSE update directly to the buyer's screen
    await publishRealtimeEvent({
      type: 'OFFER_SUBMITTED',
      targetUserIds: partRequest.buyerId ? [partRequest.buyerId] : undefined,
      payload: {
        requestId,
        offer: {
          id: offer.id,
          priceUzs: Number(offer.priceUzs),
          priceUsd: Number(offer.priceUsd),
          condition: offer.condition,
          comment: offer.comment,
          deliveryDays: offer.deliveryDays,
          sellerName: offer.seller.name,
          sellerPhone: offer.seller.phone,
          sellerTelegram: offer.seller.telegramUsername,
          sellerRegion: offer.seller.region,
          createdAt: offer.createdAt,
        },
      },
    });

    return NextResponse.json({
      success: true,
      offerId: offer.id,
      message: 'Taklifingiz xaridorga yetkazildi!',
    });
  } catch (error) {
    console.error('Submit offer error:', error);
    return NextResponse.json({ error: 'Taklif yuborishda xatolik yuz berdi' }, { status: 500 });
  }
}

