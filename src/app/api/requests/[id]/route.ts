import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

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
      offers: partRequest.offers.map((offer) => ({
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
      })),
    });
  } catch (error) {
    console.error('Fetch part request error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

