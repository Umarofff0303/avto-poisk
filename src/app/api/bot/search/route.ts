import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/redis';
import {
  calculateDistanceKm,
  parseCoordinatesFromInput,
  formatStoreLocation,
  getMapNavigationUrls,
} from '@/lib/geo-map';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';
import { queryCatalogDatabase } from '@/lib/catalog-search-service';

// ─── Validation schema ───────────────────────────────────────────────────────

const SearchQuerySchema = z.object({
  q: z.string().min(1, 'q parametri majburiy').max(200, 'q parametri 200 belgidan oshmasin'),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  sort: z.enum(['newest', 'nearest', 'price_asc', 'price_desc']).optional().default('newest'),
  page: z.coerce.number().int().min(0).optional().default(0),
  limit: z.coerce.number().int().min(1).max(10).optional().default(3),
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

function resolveSellerCoords(seller: {
  latitude: any;
  longitude: any;
  locationUrl: string | null;
  marketAddress: string | null;
  region: string | null;
  marketName: string | null;
}): { lat: number | null; lng: number | null } {
  let lat = seller.latitude != null ? Number(seller.latitude) : null;
  let lng = seller.longitude != null ? Number(seller.longitude) : null;

  if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
    // Try to parse from locationUrl or marketAddress
    const parsed = parseCoordinatesFromInput(
      seller.locationUrl,
      seller.marketAddress || seller.region
    );
    if (parsed) {
      return { lat: parsed.lat, lng: parsed.lng };
    }

    // Fallback to known Uzbekistan market coordinates
    const fallback = getFallbackCoordinates(seller.marketAddress || seller.region || undefined);
    return { lat: fallback.lat, lng: fallback.lng };
  }

  return { lat, lng };
}

// ─── GET handler ─────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    // ── Rate limiting ────────────────────────────────────────────────────────
    const ip = getClientIp(req);
    const rlKey = `rl:search:${ip}`;
    const { allowed, remaining } = await checkRateLimit(rlKey, 30, 60);

    if (!allowed) {
      return NextResponse.json(
        { error: "Juda ko'p so'rov. Biroz kuting." },
        {
          status: 429,
          headers: {
            'X-RateLimit-Remaining': '0',
            'Retry-After': '60',
          },
        }
      );
    }

    // ── Parse & validate query params ────────────────────────────────────────
    const { searchParams } = new URL(req.url);
    const rawParams = {
      q: searchParams.get('q') ?? '',
      lat: searchParams.get('lat') ?? undefined,
      lng: searchParams.get('lng') ?? undefined,
      sort: searchParams.get('sort') ?? undefined,
      page: searchParams.get('page') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
    };

    const parsed = SearchQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Noto'g'ri so'rov parametrlari", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { q, lat: userLat, lng: userLng, sort, page, limit } = parsed.data;

    const userCoords =
      userLat !== undefined && userLng !== undefined && !isNaN(userLat) && !isNaN(userLng)
        ? { lat: userLat, lng: userLng }
        : null;

    // ── Determine orderBy ─────────────────────────────────────────────────────
    let orderBy: any = { createdAt: 'desc' }; // default: newest

    if (sort === 'price_asc') {
      orderBy = { priceUzs: 'asc' };
    } else if (sort === 'price_desc') {
      orderBy = { priceUzs: 'desc' };
    }
    // 'nearest' sort is applied in-memory after distance calculation

    const skip = page * limit;

    // ── Shared PostgreSQL catalog search executor ────────────────────────────
    const fetchLimit = sort === 'nearest' ? 100 : limit;
    const fetchSkip = sort === 'nearest' ? 0 : skip;
    const { total, records: items } = await queryCatalogDatabase({
      query: q,
      take: fetchLimit,
      skip: fetchSkip,
      orderBy,
    });

    // ── Map items → response objects ─────────────────────────────────────────
    let results = items.map((item) => {
      const { lat: sellerLat, lng: sellerLng } = resolveSellerCoords(item.seller);

      let distanceKm: number | null = null;
      if (userCoords && sellerLat !== null && sellerLng !== null) {
        distanceKm = calculateDistanceKm(userCoords.lat, userCoords.lng, sellerLat, sellerLng);
      }

      const storeLocation = formatStoreLocation({
        storeName: item.seller.storeName,
        marketName: item.seller.marketName,
        marketRow: item.seller.marketRow,
        shopNumber: item.seller.shopNumber,
        marketAddress: item.seller.marketAddress,
        region: item.seller.region,
      });

      const mapUrls =
        sellerLat !== null && sellerLng !== null
          ? (() => {
              const urls = getMapNavigationUrls({
                lat: sellerLat,
                lng: sellerLng,
                title: item.seller.storeName || item.seller.name,
              });
              return { yandexUrl: urls.yandexUrl, googleUrl: urls.googleUrl };
            })()
          : { yandexUrl: null, googleUrl: null };

      const carBrands = Array.from(
        new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))
      );
      const carModels = item.compatibleModels.map((cm) => cm.carModel.name);

      return {
        id: item.id,
        title: item.title,
        priceUzs: Number(item.priceUzs),
        priceUsd: Number(item.priceUsd),
        condition: item.condition,
        oemNumber: item.oemNumber ?? null,
        images: item.images,
        carModels,
        carBrands,
        seller: {
          name: item.seller.name ?? null,
          storeName: item.seller.storeName ?? null,
          storeLocation,
          phone: item.seller.phone ?? null,
          telegramUsername: item.seller.telegramUsername ?? null,
          latitude: sellerLat,
          longitude: sellerLng,
          mapUrls,
        },
        distanceKm,
      };
    });

    // ── Apply nearest sort + paginate ─────────────────────────────────────────
    if (sort === 'nearest') {
      results.sort((a, b) => {
        const dA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
        const dB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
        return dA - dB;
      });
      results = results.slice(skip, skip + limit);
    }

    const hasMore = page * limit + results.length < total;

    return NextResponse.json(
      {
        results,
        total,
        page,
        hasMore,
      },
      {
        headers: {
          'X-RateLimit-Remaining': String(remaining),
        },
      }
    );
  } catch (error) {
    console.error('[bot/search] GET error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}
