import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseCoordinatesFromInput } from '@/lib/geo-map';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';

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
            updatedAt: true,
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

    let latitude = listing.seller.latitude != null ? Number(listing.seller.latitude) : null;
    let longitude = listing.seller.longitude != null ? Number(listing.seller.longitude) : null;
    let coordinateSource: 'exact_pin' | 'shared_map_link' | 'market_estimate' =
      latitude !== null && longitude !== null ? 'exact_pin' : 'market_estimate';
    if (latitude === null || longitude === null) {
      const linked = parseCoordinatesFromInput(listing.seller.locationUrl, null);
      if (linked && ['direct', 'google_url', 'yandex_url'].includes(linked.source)) {
        latitude = linked.lat;
        longitude = linked.lng;
        coordinateSource = 'shared_map_link';
      } else {
        const fallback = getFallbackCoordinates(listing.seller.marketName || listing.seller.marketAddress || listing.seller.region);
        latitude = fallback.lat;
        longitude = fallback.lng;
        coordinateSource = 'market_estimate';
      }
    }

    return NextResponse.json({
      id: listing.id,
      title: listing.title,
      normalizedTitle: listing.normalizedTitle,
      oemNumber: listing.oemNumber,
      category: listing.category,
      condition: listing.condition,
      origin: listing.origin,
      priceUsd: Number(listing.priceUsd),
      priceUzs: Number(listing.priceUzs),
      currency: listing.currency,
      description: listing.description,
      images: listing.images,
      status: listing.status,
      contactClicks: listing.contactClicks,
      createdAt: listing.createdAt.toISOString(),
      updatedAt: listing.updatedAt.toISOString(),
      sellerLastActiveAt: listing.seller.updatedAt.toISOString(),
      seller: {
        ...listing.seller,
        latitude,
        longitude,
        coordinateSource,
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
