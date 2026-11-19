import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { checkRateLimit } from '@/lib/redis';

const CreateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional().nullable(),
  buyerName: z.string().max(100).optional().nullable(),
  requestId: z.string().optional().nullable(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sellerId } = await params;

    const seller = await prisma.user.findUnique({
      where: { id: sellerId },
      select: {
        id: true,
        name: true,
        storeName: true,
        marketAddress: true,
        region: true,
        isVerified: true,
        role: true,
      },
    });

    if (!seller || (seller.role !== 'SELLER' && seller.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Sotuvchi topilmadi' }, { status: 404 });
    }

    const reviews = await prisma.sellerReview.findMany({
      where: { sellerId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        rating: true,
        comment: true,
        buyerName: true,
        createdAt: true,
        buyer: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    const totalReviews = reviews.length;
    const averageRating =
      totalReviews > 0
        ? Math.round((reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews) * 10) / 10
        : 5.0;

    return NextResponse.json({
      seller,
      totalReviews,
      averageRating,
      reviews,
    });
  } catch (error) {
    console.error('Fetch seller reviews error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sellerId } = await params;
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    // Rate limiting: 5 reviews per 10 minutes per IP
    const rateCheck = await checkRateLimit(`rate:review:${ip}`, 5, 600);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Juda ko‘p so‘rov yuborildi. Iltimos, birozdan so‘ng urinib ko‘ring.' },
        { status: 429 }
      );
    }

    const session = await auth();
    const buyerId = session?.user?.id || null;

    // Prevent seller from reviewing themselves
    if (buyerId && buyerId === sellerId) {
      return NextResponse.json(
        { error: 'Sotuvchi o‘ziga sharh qoldira olmaydi' },
        { status: 400 }
      );
    }

    const seller = await prisma.user.findUnique({
      where: { id: sellerId },
      select: { id: true, role: true },
    });

    if (!seller || (seller.role !== 'SELLER' && seller.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Sotuvchi topilmadi' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = CreateReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Sharh ma’lumotlari noto‘g‘ri', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { rating, comment, buyerName, requestId } = parsed.data;

    const review = await prisma.sellerReview.create({
      data: {
        sellerId,
        buyerId,
        rating,
        comment: comment || null,
        buyerName: buyerName || session?.user?.name || 'Xaridor',
        requestId: requestId || null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Sharhingiz muvaffaqiyatli saqlandi!',
      review,
    });
  } catch (error) {
    console.error('Create seller review error:', error);
    return NextResponse.json({ error: 'Sharh saqlashda xatolik yuz berdi' }, { status: 500 });
  }
}
