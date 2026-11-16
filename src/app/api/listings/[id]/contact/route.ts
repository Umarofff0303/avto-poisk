import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';
    const limit = await checkRateLimit(`ratelimit:contact:${clientIp}`, 30, 60);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'So‘rovlar soni oshib ketdi. Bir ozdan so‘ng qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const channel = body.channel === 'telegram' ? 'TELEGRAM' : 'PHONE';

    // Atomically increment contactClicks count on listing
    const listing = await prisma.listing.update({
      where: { id },
      data: {
        contactClicks: { increment: 1 },
      },
      select: {
        id: true,
        contactClicks: true,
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

    return NextResponse.json({
      success: true,
      channel,
      contactClicks: listing.contactClicks,
      seller: {
        name: listing.seller.name,
        phone: listing.seller.phone,
        telegramUsername: listing.seller.telegramUsername,
        region: listing.seller.region,
      },
    });
  } catch (error) {
    console.error('Contact click error:', error);
    return NextResponse.json(
      { error: 'Bog‘lanish ma’lumotlarini olishda xatolik' },
      { status: 500 }
    );
  }
}

