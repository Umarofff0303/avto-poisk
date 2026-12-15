import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { publishRealtimeEvent } from '@/lib/realtime';
import { notifySellersAboutPartRequest } from '@/lib/telegram-bot';
import { appendGuestTokenId } from '@/lib/guest-token';
import { getClientIp } from '@/lib/request-ip';
import { checkContentLengthLimit, getOrSetShortMemoryCache } from '@/lib/load-guard';

const CreatePartRequestSchema = z.object({
  partName: z.string().min(2, 'Detal nomi kamida 2 ta belgi bo‘lishi kerak').max(200),
  carModelId: z.string({ error: 'Model tanlanishi shart' }).trim().min(1, 'Model tanlanishi shart'),
  carBrand: z.string().optional().nullable(),
  carModel: z.string().optional().nullable(),
  year: z.union([z.number(), z.string()]).optional().nullable(),
  vinCode: z.string().max(30).optional().nullable(),
  condition: z.enum(['NEW', 'USED', 'ORIGINAL', 'ANALOG']).optional().nullable(),
  region: z.string().optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  images: z.array(z.string()).optional(),
  buyerPhone: z.string().min(7, 'Telefon raqamini to‘g‘ri kiriting'),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(40, Math.max(1, Number(searchParams.get('limit')) || 20));
    const offset = Math.max(0, Math.min(10000, Number(searchParams.get('offset')) || 0));
    const mine = searchParams.get('mine') === 'true';
    const session = mine ? await auth() : null;
    if (mine && !session?.user?.id) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'So‘rovlaringizni ko‘rish uchun tizimga kiring.' }, { status: 401 });
    const where = mine ? { buyerId: session!.user!.id! } : { status: 'OPEN' as const };

    const fetchRequests = async () => {
      const [total, items] = await Promise.all([
        prisma.partRequest.count({ where }),
        prisma.partRequest.findMany({
          where,
          take: limit,
          skip: offset,
          include: {
            carModel: {
              include: { brand: true },
            },
            _count: { select: { offers: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const requests = items.map((r) => ({
        id: r.id,
        partName: r.partName,
        carBrand: r.carModel?.brand?.name || 'Noma‘lum',
        carModel: r.carModel?.name || r.carModelName || 'Noma‘lum',
        year: r.year,
        condition: r.condition,
        region: r.region,
        status: r.status,
        offersCount: r._count.offers,
        createdAt: r.createdAt.toISOString(),
      }));

      return { requests, total };
    };

    const payload = mine
      ? await fetchRequests()
      : await getOrSetShortMemoryCache(`requests:open:${limit}:${offset}`, 2000, fetchRequests);

    return NextResponse.json(payload);
  } catch (error) {
    console.error('List requests error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);

    const session = await auth().catch(() => null);
    const buyerId = session?.user?.id || null;

    // Rate limit: max 10 requests per 10 minutes per IP/user
    const rateLimitKey = buyerId ? `ratelimit:requests:user:${buyerId}` : `ratelimit:requests:ip:${clientIp}`;
    const limit = await checkRateLimit(rateLimitKey, 10, 600);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'So‘rovlar soni oshib ketdi. Iltimos, 10 daqiqadan so‘ng qayta urinib ko‘ring' },
        { status: 429, headers: { 'Retry-After': '60' } }
      );
    }

    const tooLarge = checkContentLengthLimit(req, 64 * 1024, 'So‘rov hajmi juda katta.');
    if (tooLarge) return tooLarge;

    const body = await req.json().catch(() => null);
    const parsed = CreatePartRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ma’lumotlar noto‘g‘ri kiritildi', message: parsed.error.issues[0].message, details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      partName,
      carModelId,
      carBrand,
      carModel,
      year,
      vinCode,
      condition,
      region,
      description,
      images,
      buyerPhone,
    } = parsed.data;

    const parsedYear = year ? parseInt(String(year), 10) : null;
    const catalogModel = await prisma.carModel.findUnique({ where: { id: carModelId }, include: { brand: true } });
    if (!catalogModel) return NextResponse.json({ error: 'INVALID_MODEL', message: 'Avtomobil modelini katalogdan qayta tanlang.' }, { status: 400 });

    // 1. Create PartRequest record
    const partRequest = await prisma.partRequest.create({
      data: {
        buyerId,
        partName,
        carModelId,
        year: parsedYear && !isNaN(parsedYear) ? parsedYear : null,
        vinCode: vinCode || null,
        condition: condition || null,
        region: region || null,
        description: description || null,
        images: Array.isArray(images) ? images : [],
        buyerPhone,
        status: 'OPEN',
      },
      include: {
        carModel: {
          include: { brand: true },
        },
      },
    });

    const brandName = catalogModel.brand.name;
    const modelName = catalogModel.name;

    // 2. Resolve matching sellers whose specializationBrands include this vehicle brand
    const matchingSellers = await prisma.user.findMany({
      where: {
        role: 'SELLER',
        OR: [
          { specializationBrands: { has: brandName } },
          { specializationBrands: { isEmpty: true } }, // General sellers receive all
        ],
      },
      take: 500,
      select: {
        id: true,
        telegramId: true,
        name: true,
      },
    });

    // 3. Broadcast real-time SSE event to online sellers
    await publishRealtimeEvent({
      type: 'PART_REQUEST_CREATED',
      targetRoles: ['SELLER'],
      targetBrands: [brandName],
      payload: {
        requestId: partRequest.id,
        partName: partRequest.partName,
        carBrand: brandName,
        carModel: modelName,
        year: partRequest.year,
        region: partRequest.region,
        createdAt: partRequest.createdAt,
      },
    });

    // 4. Send Telegram Bot notification with WebApp Inline button to matching sellers
    // Run asynchronously without blocking response with rate limiting (~25 msgs/sec)
    (async () => {
      for (const seller of matchingSellers) {
        if (seller.telegramId) {
          await notifySellersAboutPartRequest({
            sellerTelegramId: seller.telegramId,
            requestId: partRequest.id,
            partName: partRequest.partName,
            carBrand: brandName,
            carModel: modelName,
            year: partRequest.year,
            condition: partRequest.condition,
            region: partRequest.region,
          });
          // Throttle to prevent Telegram 429 rate limit (~25 messages/second)
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      }
    })().catch((botErr) => console.error('Error during Telegram broadcast:', botErr));

    const response = NextResponse.json({
      success: true,
      requestId: partRequest.id,
      matchedSellersCount: matchingSellers.length,
      message: 'So‘rovingiz barcha mos sotuvchilarga yuborildi!',
    });

    // If request was created by an unauthenticated guest, issue/update httpOnly guestToken cookie
    if (!buyerId) {
      const existingToken =
        req.cookies?.get?.('guestToken')?.value ||
        req.headers?.get?.('cookie')?.match(/(?:^|;\s*)guestToken=([^;]+)/)?.[1];
      const updatedToken = appendGuestTokenId(existingToken, partRequest.id);
      response.cookies.set('guestToken', updatedToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60, // 30 days
      });
    }

    return response;
  } catch (error) {
    console.error('PartRequest creation error:', error);
    return NextResponse.json({ error: 'So‘rovni yaratishda server xatosi' }, { status: 500 });
  }
}

