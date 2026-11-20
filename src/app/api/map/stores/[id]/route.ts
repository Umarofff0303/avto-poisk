import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getMapNavigationUrls, formatStoreLocation, parseCoordinatesFromInput } from '@/lib/geo-map';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'STORE_ID_REQUIRED' }, { status: 400 });
    }

    const seller = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        region: true,
        storeName: true,
        marketName: true,
        marketRow: true,
        shopNumber: true,
        marketAddress: true,
        addressNote: true,
        locationUrl: true,
        latitude: true,
        longitude: true,
        isVerified: true,
        specializationBrands: true,
        createdAt: true,
        sellerReviews: {
          select: {
            id: true,
            rating: true,
            comment: true,
            buyerName: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        listings: {
          where: { status: 'ACTIVE' },
          select: {
            id: true,
            title: true,
            oemNumber: true,
            category: true,
            condition: true,
            priceUzs: true,
            priceUsd: true,
            currency: true,
            images: true,
            deliveryAvailable: true,
            createdAt: true,
            compatibleModels: {
              select: {
                carModel: {
                  select: { name: true, brand: { select: { name: true } } },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!seller) {
      return NextResponse.json({ error: 'STORE_NOT_FOUND' }, { status: 404 });
    }

    let lat = seller.latitude != null ? Number(seller.latitude) : null;
    let lng = seller.longitude != null ? Number(seller.longitude) : null;
    let coordinateSource: 'seller_pin' | 'shared_map_link' | 'market_estimate' =
      lat !== null && lng !== null ? 'seller_pin' : 'market_estimate';

    if (lat === null || lng === null) {
      const linked = parseCoordinatesFromInput(seller.locationUrl, null);
      if (linked && ['direct', 'google_url', 'yandex_url'].includes(linked.source)) {
        lat = linked.lat;
        lng = linked.lng;
        coordinateSource = 'shared_map_link';
      } else {
        const fb = getFallbackCoordinates(seller.marketName || seller.marketAddress || seller.region);
        lat = fb.lat;
        lng = fb.lng;
        coordinateSource = 'market_estimate';
      }
    }

    const navUrls = getMapNavigationUrls({
      lat,
      lng,
      title: seller.storeName || seller.name || 'AvtoPoisk Do‘koni',
    });

    const reviews = seller.sellerReviews || [];
    const avgRating =
      reviews.length > 0
        ? Number(
            (
              reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
            ).toFixed(1)
          )
        : 5.0;

    return NextResponse.json({
      store: {
        id: seller.id,
        storeName: seller.storeName || seller.name || 'Avto Do‘kon',
        sellerName: seller.name,
        phone: seller.phone,
        region: seller.region,
        marketName: seller.marketName || 'Avtomobil bozori',
        marketRow: seller.marketRow,
        shopNumber: seller.shopNumber,
        formattedAddress: formatStoreLocation({
          storeName: seller.storeName,
          marketName: seller.marketName,
          marketRow: seller.marketRow,
          shopNumber: seller.shopNumber,
          marketAddress: seller.marketAddress,
          region: seller.region,
        }),
        addressNote: seller.addressNote,
        latitude: lat,
        longitude: lng,
        coordinateSource,
        isVerified: seller.isVerified,
        specializationBrands: seller.specializationBrands,
        rating: avgRating,
        reviewsCount: reviews.length,
        reviews,
        yandexUrl: navUrls.yandexUrl,
        yandexRouteUrl: navUrls.yandexRouteUrl,
        googleUrl: navUrls.googleUrl,
      },
      listings: seller.listings.map((item) => ({
        id: item.id,
        title: item.title,
        oemNumber: item.oemNumber,
        category: item.category,
        condition: item.condition,
        priceUzs: Number(item.priceUzs),
        priceUsd: Number(item.priceUsd),
        currency: item.currency,
        images: item.images,
        deliveryAvailable: item.deliveryAvailable,
        carBrands: Array.from(
          new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))
        ),
        carModels: item.compatibleModels.map((cm) => cm.carModel.name),
        createdAt: item.createdAt.toISOString(),
      })),
      totalListings: seller.listings.length,
    });
  } catch (error) {
    console.error('[Store Detail API Error]:', error);
    return NextResponse.json(
      { error: 'SERVER_ERROR', message: 'Do‘kon ma’lumotlarini yuklab bo‘lmadi' },
      { status: 500 }
    );
  }
}
