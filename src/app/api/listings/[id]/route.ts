import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true,
            name: true,
            phone: true,
            region: true,
            telegramUsername: true,
            storeName: true,
            marketName: true,
            marketRow: true,
            shopNumber: true,
            marketAddress: true,
            locationUrl: true,
            latitude: true,
            longitude: true,
            isVerified: true,
          },
        },
        compatibleModels: {
          include: {
            carModel: {
              select: {
                id: true,
                name: true,
                brand: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!listing) {
      return NextResponse.json({ error: 'E‘lon topilmadi' }, { status: 404 });
    }

    return NextResponse.json({
      id: listing.id,
      title: listing.title,
      normalizedTitle: listing.normalizedTitle,
      oemNumber: listing.oemNumber,
      category: listing.category,
      condition: listing.condition,
      priceUsd: Number(listing.priceUsd),
      priceUzs: Number(listing.priceUzs),
      currency: listing.currency,
      description: listing.description,
      images: listing.images,
      status: listing.status,
      contactClicks: listing.contactClicks,
      createdAt: listing.createdAt.toISOString(),
      seller: {
        ...listing.seller,
        latitude: listing.seller.latitude ? Number(listing.seller.latitude) : null,
        longitude: listing.seller.longitude ? Number(listing.seller.longitude) : null,
      },
      compatibleModels: listing.compatibleModels.map((cm) => ({
        id: cm.carModel.id,
        name: cm.carModel.name,
        brandName: cm.carModel.brand.name,
      })),
    });
  } catch (error) {
    console.error('Get listing by ID error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}
