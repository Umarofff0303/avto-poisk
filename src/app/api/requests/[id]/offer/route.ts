import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { publishRealtimeEvent } from '@/lib/realtime';
import { notifyBuyerAboutOffer } from '@/lib/telegram-bot';

const OfferInputSchema = z.object({
  price: z.union([z.number(), z.string()]),
  currency: z.enum(['UZS', 'USD']).default('UZS'),
  condition: z.enum(['NEW', 'USED']).default('NEW'),
  comment: z.string().max(1000).optional().nullable(),
  deliveryDays: z.union([z.number(), z.string()]).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;
    if (userRole !== 'SELLER' && userRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Faqat sotuvchilar va administratorlar narx taklif qila oladi' },
        { status: 403 }
      );
    }

    const { id: requestId } = await params;
    const sellerId = session.user.id;

    // Rate limit: 30 offer submissions per minute per seller
    const rateCheck = await checkRateLimit(`rate:offer:${sellerId}`, 30, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Juda ko‘p so‘rov yuborildi. Iltimos, biroz kuting.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = OfferInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Taklif ma’lumotlari noto‘g‘ri kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { price, currency, condition, comment, deliveryDays } = parsed.data;

    const numericPrice = typeof price === 'number' ? price : parseFloat(price);
    if (isNaN(numericPrice) || numericPrice <= 0) {
      return NextResponse.json({ error: 'Narxni to‘g‘ri kiriting' }, { status: 400 });
    }

    // Check request exists and is OPEN
    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
      include: { buyer: true, carModel: { include: { brand: true } } },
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

    const parsedDeliveryDays = deliveryDays ? parseInt(String(deliveryDays), 10) : 0;

    // Check if seller already has an offer for this request
    const existingOffer = await prisma.requestOffer.findFirst({
      where: { requestId, sellerId },
    });

    let offer;
    if (existingOffer) {
      offer = await prisma.requestOffer.update({
        where: { id: existingOffer.id },
        data: {
          priceUsd,
          priceUzs,
          condition,
          comment: comment || null,
          deliveryDays: isNaN(parsedDeliveryDays) ? 0 : parsedDeliveryDays,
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
    } else {
      offer = await prisma.requestOffer.create({
        data: {
          requestId,
          sellerId,
          priceUsd,
          priceUzs,
          condition,
          comment: comment || null,
          deliveryDays: isNaN(parsedDeliveryDays) ? 0 : parsedDeliveryDays,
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
    }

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

    // Notify buyer via Telegram if linked
    if (partRequest.buyer?.telegramId) {
      notifyBuyerAboutOffer({
        buyerTelegramId: partRequest.buyer.telegramId,
        requestId,
        partName: partRequest.partName,
        carBrand: partRequest.carModel?.brand?.name,
        carModel: partRequest.carModel?.name || partRequest.carModelName,
        priceUzs: Number(offer.priceUzs),
        priceUsd: Number(offer.priceUsd),
        sellerName: offer.seller.name,
        condition: offer.condition,
        comment: offer.comment,
      }).catch((tgErr) => console.error('Error notifying buyer via Telegram:', tgErr));
    }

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

