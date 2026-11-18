import { Prisma } from '@prisma/client';
import { z } from 'zod';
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
    const parsed = z.object({ channel: z.enum(['phone', 'telegram']) }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_CHANNEL', message: 'Aloqa turini tanlang.' }, { status: 400 });
    const channel = parsed.data.channel === 'telegram' ? 'TELEGRAM' : 'PHONE';

    // Atomically increment contactClicks count on listing
    const listing = await prisma.listing.update({
      where: { id, status: 'ACTIVE' },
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return NextResponse.json({ error: 'NOT_FOUND', message: 'E’lon mavjud emas yoki sotilgan.' }, { status: 404 });
    console.error('Contact click error:', error);
    return NextResponse.json(
      { error: 'Bog‘lanish ma’lumotlarini olishda xatolik' },
      { status: 500 }
    );
  }
}

