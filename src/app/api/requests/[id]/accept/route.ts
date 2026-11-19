import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { publishRealtimeEvent } from '@/lib/realtime';
import { verifyGuestToken } from '@/lib/guest-token';
import { notifySellerOfferAccepted } from '@/lib/telegram-bot';

const AcceptOfferSchema = z.object({
  offerId: z.string().min(1, 'Taklif identifikatori ko‘rsatilishi shart'),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requestId } = await params;
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    // Rate limiting: 20 accept requests per 5 minutes
    const rateCheck = await checkRateLimit(`rate:accept:${ip}`, 20, 300);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Juda ko‘p so‘rov yuborildi. Iltimos, biroz kuting.' },
        { status: 429 }
      );
    }

    const session = await auth();
    const guestCookie = req.cookies.get('guestToken')?.value;

    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
      include: {
        buyer: true,
        carModel: { include: { brand: true } },
        offers: {
          include: {
            seller: true,
          },
        },
      },
    });

    if (!partRequest) {
      return NextResponse.json({ error: 'So‘rov topilmadi' }, { status: 404 });
    }

    // Verify ownership: logged in buyer, ADMIN, or guest with valid guestToken
    const isOwnerBuyer = Boolean(session?.user?.id && partRequest.buyerId === session.user.id);
    const isAdmin = (session?.user as any)?.role === 'ADMIN';
    const isOwnerGuest = Boolean(guestCookie && verifyGuestToken(guestCookie, requestId));

    if (!isOwnerBuyer && !isAdmin && !isOwnerGuest) {
      return NextResponse.json(
        { error: 'Ushbu so‘rov bo‘yicha taklifni qabul qilishga ruxsat yo‘q' },
        { status: 403 }
      );
    }

    // Check if request is still open
    if (partRequest.status !== 'OPEN') {
      return NextResponse.json(
        { error: 'Ushbu so‘rov allaqachon yopilgan yoki qabul qilingan' },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = AcceptOfferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Noto‘g‘ri ma’lumot', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { offerId } = parsed.data;
    const selectedOffer = partRequest.offers.find((o) => o.id === offerId);
    if (!selectedOffer) {
      return NextResponse.json(
        { error: 'Tanlangan narx taklifi topilmadi' },
        { status: 404 }
      );
    }

    // Atomically accept this offer, reset other offers, and mark request as FULFILLED
    await prisma.$transaction([
      prisma.requestOffer.updateMany({
        where: { requestId },
        data: { isAccepted: false },
      }),
      prisma.requestOffer.update({
        where: { id: offerId },
        data: { isAccepted: true },
      }),
      prisma.partRequest.update({
        where: { id: requestId },
        data: { status: 'FULFILLED' },
      }),
    ]);

    // Broadcast SSE to real-time subscribers
    await publishRealtimeEvent({
      type: 'OFFER_ACCEPTED',
      targetUserIds: [partRequest.buyerId, selectedOffer.sellerId].filter(Boolean) as string[],
      payload: {
        requestId,
        acceptedOfferId: offerId,
        sellerId: selectedOffer.sellerId,
        partName: partRequest.partName,
      },
    });

    // Notify winning seller via Telegram Bot if connected
    if (selectedOffer.seller.telegramId) {
      const carName = `${partRequest.carModel?.brand?.name || ''} ${partRequest.carModel?.name || partRequest.carModelName || ''}`.trim();
      notifySellerOfferAccepted({
        sellerTelegramId: selectedOffer.seller.telegramId,
        requestId,
        partName: partRequest.partName,
        carName: carName || undefined,
        priceUzs: Number(selectedOffer.priceUzs),
        priceUsd: Number(selectedOffer.priceUsd),
        buyerPhone: partRequest.buyerPhone || partRequest.buyer?.phone,
        buyerName: partRequest.buyer?.name || 'Xaridor',
      }).catch((tgErr) => console.error('Failed to notify accepted seller:', tgErr));
    }

    return NextResponse.json({
      success: true,
      message: 'Taklif muvaffaqiyatli qabul qilindi va so‘rov yopildi!',
      requestId,
      offerId,
    });
  } catch (error) {
    console.error('Accept offer error:', error);
    return NextResponse.json(
      { error: 'Taklifni qabul qilishda xatolik yuz berdi' },
      { status: 500 }
    );
  }
}
