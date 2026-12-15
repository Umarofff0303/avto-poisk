import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  calculateDistanceKm,
  parseCoordinatesFromInput,
  getMapNavigationUrls,
  resolveStoreYandexUrl,
  formatStoreLocation,
  REGION_COORDINATES,
} from '@/lib/geo-map';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';
import { buildCatalogSearchWhere } from '@/lib/catalog-search-query';
import { getOrSetShortMemoryCache } from '@/lib/load-guard';

const MapQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  region: z.string().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(1000).optional(),
  minLat: z.coerce.number().min(-90).max(90).optional(),
  minLng: z.coerce.number().min(-180).max(180).optional(),
  maxLat: z.coerce.number().min(-90).max(90).optional(),
  maxLng: z.coerce.number().min(-180).max(180).optional(),
  modelId: z.string().max(100).optional(),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  category: z.string().max(100).optional(),
  condition: z.enum(['NEW', 'USED', 'ORIGINAL', 'ANALOG']).optional(),
  origin: z.enum(['ORIGINAL', 'ANALOG']).optional(),
  fitOnly: z.enum(['true', 'false']).optional(),
  minPrice: z.coerce.number().finite().min(0).optional(),
  maxPrice: z.coerce.number().finite().min(0).optional(),
  currency: z.enum(['UZS', 'USD']).default('UZS'),
  delivery: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
}).refine(input => input.minPrice === undefined || input.maxPrice === undefined || input.minPrice <= input.maxPrice, { message: 'Minimal narx maksimal narxdan katta bo‘lmasin.' });

export async function GET(req: NextRequest) {
  try {
    const params = Object.fromEntries(req.nextUrl.searchParams);
    const parsed = MapQuerySchema.safeParse(params);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'INVALID_QUERY', message: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const {
      q,
      region,
      lat: userLat,
      lng: userLng,
      radiusKm,
      minLat,
      minLng,
      maxLat,
      maxLng,
      modelId,
      year,
      category,
      condition,
      origin,
      fitOnly,
      minPrice,
      maxPrice,
      currency,
      delivery,
      limit,
    } = parsed.data;

    const hasUserCoords = userLat !== undefined && userLng !== undefined;
    const hasBounds =
      minLat !== undefined &&
      minLng !== undefined &&
      maxLat !== undefined &&
      maxLng !== undefined;

    // Determine map center
    let centerLat = 41.2235;
    let centerLng = 69.2154;
    let centerLabel = 'Toshkent (Sergeli avtobozor)';

    if (hasUserCoords) {
      centerLat = userLat!;
      centerLng = userLng!;
      centerLabel = 'Sizning joylashuvingiz';
    } else if (region) {
      const fb = getFallbackCoordinates(region);
      centerLat = fb.lat;
      centerLng = fb.lng;
      centerLabel = fb.name || region;
    }

    // Build database query
    const where: Prisma.ListingWhereInput = {
      status: 'ACTIVE',
      ...(condition ? { condition } : {}),
      ...(origin ? { origin } : {}),
      ...(delivery === 'true' ? { deliveryAvailable: true } : {}),
      ...(modelId ? { compatibleModels: { some: {
        carModelId: modelId,
        ...(fitOnly === 'true' ? { status: 'CONFIRMED' as const } : { status: { not: 'INCOMPATIBLE' as const } }),
        ...(year ? { AND: [
          { OR: [{ yearFrom: null }, { yearFrom: { lte: year } }] },
          { OR: [{ yearTo: null }, { yearTo: { gte: year } }] },
          { OR: [{ yearFrom: { not: null } }, { yearTo: { not: null } }, { carModel: { OR: [{ years: { has: year } }, { years: { isEmpty: true } }] } }] },
        ] } : {}),
      } } } : {}),
      ...((minPrice !== undefined || maxPrice !== undefined) ? { [currency === 'USD' ? 'priceUsd' : 'priceUzs']: { gte: minPrice, lte: maxPrice } } : {}),
      ...(category && category !== 'all'
        ? { category: { contains: category, mode: 'insensitive' } }
        : {}),
    };

    // Keyword search
    if (q) {
      const queryWhere = buildCatalogSearchWhere(q);
      where.AND = Array.isArray(queryWhere.AND) ? queryWhere.AND : [];
    }

    // Regional filter
    if (region) {
      const cleanRegion = region.replace(/ viloyati| shahar/gi, '').trim();
      where.seller = {
        OR: [
          { region: { contains: cleanRegion, mode: 'insensitive' } },
          { marketAddress: { contains: cleanRegion, mode: 'insensitive' } },
          { marketName: { contains: cleanRegion, mode: 'insensitive' } },
        ],
      };
    }

    // Fetch and aggregate map listings with short singleflight cache to absorb concurrent bursts
    const mapCacheKey = `map:${req.nextUrl.searchParams.toString()}`;
    const payload = await getOrSetShortMemoryCache(mapCacheKey, 5000, async () => {
    // Fetch active listings with complete seller and vehicle data
    const listingsRaw = await prisma.listing.findMany({
      where,
      take: limit,
      include: {
        seller: {
          select: {
            id: true,
            name: true,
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
            sellerReviews: {
              select: { rating: true },
            },
          },
        },
        compatibleModels: {
          include: {
            carModel: {
              select: { id: true, name: true, brand: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Group listings into stores and compute coordinates & distances
    const storeMap = new Map<string, any>();
    const processedListings: any[] = [];

    for (const item of listingsRaw) {
      const seller = item.seller;
      let lat = seller.latitude != null ? Number(seller.latitude) : null;
      let lng = seller.longitude != null ? Number(seller.longitude) : null;
      let coordinateSource: 'exact_pin' | 'shared_map_link' | 'market_estimate' =
        lat !== null && lng !== null ? 'exact_pin' : 'market_estimate';

      // Respect exact coordinates embedded in a seller-provided Google/Yandex map URL.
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

      // Filter by bounding box if zooming/panning
      if (hasBounds) {
        if (
          lat < Math.min(minLat!, maxLat!) ||
          lat > Math.max(minLat!, maxLat!) ||
          lng < Math.min(minLng!, maxLng!) ||
          lng > Math.max(minLng!, maxLng!)
        ) {
          continue;
        }
      }

      // Calculate distance if reference coordinates exist
      let distanceKm: number | null = null;
      if (hasUserCoords && lat !== null && lng !== null) {
        distanceKm = calculateDistanceKm(userLat!, userLng!, lat, lng);
        if (radiusKm && distanceKm > radiusKm) {
          continue;
        }
      } else if (region && lat !== null && lng !== null) {
        distanceKm = calculateDistanceKm(centerLat, centerLng, lat, lng);
      }

      const navUrls = getMapNavigationUrls({
        lat,
        lng,
        title: seller.storeName || seller.name || 'AvtoPoisk Do‘koni',
      });
      const resolvedYandexUrl =
        resolveStoreYandexUrl({
          locationUrl: seller.locationUrl,
          latitude: lat,
          longitude: lng,
          title: seller.storeName || seller.name || 'AvtoPoisk Do‘koni',
        }) || navUrls.yandexUrl;

      const formattedListing = {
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
        sellerId: seller.id,
        storeName: seller.storeName || seller.name,
        marketName: seller.marketName || 'Avtobozor',
        marketRow: seller.marketRow || null,
        shopNumber: seller.shopNumber || null,
        marketAddress: seller.marketAddress || seller.region,
        addressNote: seller.addressNote || null,
        latitude: lat,
        longitude: lng,
        coordinateSource,
        distanceKm,
        carBrands: Array.from(
          new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))
        ),
        carModels: item.compatibleModels.map((cm) => cm.carModel.name),
        yandexUrl: resolvedYandexUrl,
        yandexRouteUrl: navUrls.yandexRouteUrl,
        googleUrl: navUrls.googleUrl,
      };

      processedListings.push(formattedListing);

      // Group into Store Card
      if (!storeMap.has(seller.id)) {
        const reviews = seller.sellerReviews || [];
        const avgRating =
          reviews.length > 0
            ? Number(
                (
                  reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
                ).toFixed(1)
              )
            : 5.0;

        storeMap.set(seller.id, {
          sellerId: seller.id,
          storeName: seller.storeName || seller.name || 'Avto Ehtiyot Qismlar',
          sellerName: seller.name,
          phone: seller.phone,
          region: seller.region,
          marketName: seller.marketName || 'Avtomobil bozori',
          marketRow: seller.marketRow,
          shopNumber: seller.shopNumber,
          marketAddress: formatStoreLocation({
            storeName: seller.storeName,
            marketName: seller.marketName,
            marketRow: seller.marketRow,
            shopNumber: seller.shopNumber,
            marketAddress: seller.marketAddress,
            region: seller.region,
          }),
          addressNote: seller.addressNote,
          locationUrl: seller.locationUrl,
          latitude: lat,
          longitude: lng,
          coordinateSource,
          distanceKm,
          isVerified: seller.isVerified,
          rating: avgRating,
          reviewsCount: reviews.length,
          listingsCount: 0,
          listings: [],
          yandexUrl: resolvedYandexUrl,
          yandexRouteUrl: navUrls.yandexRouteUrl,
          googleUrl: navUrls.googleUrl,
        });
      }

      const store = storeMap.get(seller.id);
      store.listingsCount += 1;
      if (store.listings.length < 5) {
        store.listings.push({
          id: item.id,
          title: item.title,
          priceUzs: Number(item.priceUzs),
          priceUsd: Number(item.priceUsd),
          images: item.images,
        });
      }
    }

    const stores = Array.from(storeMap.values());

    // Sort by proximity if coordinates are available
    if (hasUserCoords) {
      stores.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
      processedListings.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }

    return {
      center: {
        lat: centerLat,
        lng: centerLng,
        label: centerLabel,
        region: region || null,
      },
      stats: {
        totalStores: stores.length,
        totalListings: processedListings.length,
      },
      stores,
      listings: processedListings,
    };
    });

    return NextResponse.json(payload);
  } catch (error) {
    console.error('[Map API Error]:', error);
    return NextResponse.json(
      { error: 'MAP_QUERY_FAILED', message: 'Xarita ma’lumotlarini yuklab bo‘lmadi' },
      { status: 500 }
    );
  }
}
