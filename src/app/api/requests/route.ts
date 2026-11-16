import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { publishRealtimeEvent } from '@/lib/realtime';
import { notifySellersAboutPartRequest } from '@/lib/telegram-bot';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const [total, items] = await Promise.all([
      prisma.partRequest.count({ where: { status: 'OPEN' } }),
      prisma.partRequest.findMany({
        where: { status: 'OPEN' },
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

    return NextResponse.json({ requests, total });
  } catch (error) {
    console.error('List requests error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth().catch(() => null);
    const buyerId = session?.user?.id || null;

    const body = await req.json();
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
    } = body;

    if (!partName || !carModelId || !buyerPhone) {
      return NextResponse.json({ error: 'Majburiy maydonlar to‘liq kiritilmadi' }, { status: 400 });
    }

    // 1. Create PartRequest record
    const partRequest = await prisma.partRequest.create({
      data: {
        buyerId,
        partName,
        carModelId,
        year: year ? parseInt(year, 10) : null,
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

    const brandName = carBrand || partRequest.carModel?.brand?.name || 'Noma‘lum';
    const modelName = carModel || partRequest.carModel?.name || 'Noma‘lum';

    // 2. Resolve matching sellers whose specializationBrands include this vehicle brand
    const matchingSellers = await prisma.user.findMany({
      where: {
        role: 'SELLER',
        OR: [
          { specializationBrands: { has: brandName } },
          { specializationBrands: { isEmpty: true } }, // General sellers receive all
        ],
      },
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

    return NextResponse.json({
      success: true,
      requestId: partRequest.id,
      matchedSellersCount: matchingSellers.length,
      message: 'So‘rovingiz barcha mos sotuvchilarga yuborildi!',
    });
  } catch (error) {
    console.error('PartRequest creation error:', error);
    return NextResponse.json({ error: 'So‘rovni yaratishda server xatosi' }, { status: 500 });
  }
}

