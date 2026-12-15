import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';

const CreateListingSchema = z.object({
  title: z.string().min(2, 'Nom kamida 2 ta belgidan iborat bo‘lishi kerak').max(200),
  oemNumber: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  condition: z.enum(['NEW', 'USED']).optional(),
  origin: z.enum(['ORIGINAL', 'ANALOG']).nullable().optional(),
  currency: z.enum(['UZS', 'USD']).optional(),
  price: z.union([z.number(), z.string()]),
  description: z.string().optional().nullable(),
  carModelIds: z.array(z.string()).min(1, 'Kamida bitta mos model tanlang'),
  images: z.array(z.string()).optional(),
});

import { calculateDistanceKm, parseCoordinatesFromInput } from '@/lib/geo-map';
import { checkContentLengthLimit } from '@/lib/load-guard';
import { parseSharedPartIds } from '@/lib/parts-list-share';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idsParam = searchParams.get('ids');
    const sharedIds = parseSharedPartIds(idsParam);
    const modelId = searchParams.get('modelId');
    const condition = searchParams.get('condition');
    const sellerId = searchParams.get('sellerId');
    const region = searchParams.get('region');
    const latParam = parseFloat(searchParams.get('lat') || '');
    const lngParam = parseFloat(searchParams.get('lng') || '');
    const rawLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const rawOffset = Number.parseInt(searchParams.get('offset') || '0', 10);
    const limit = sharedIds.length
      ? sharedIds.length
      : Number.isFinite(rawLimit)
        ? Math.min(Math.max(rawLimit, 1), 100)
        : 20;
    const offset = sharedIds.length
      ? 0
      : Number.isFinite(rawOffset)
        ? Math.min(Math.max(rawOffset, 0), 5000)
        : 0;

    const where: any = { status: 'ACTIVE' };
    if (sharedIds.length) where.id = { in: sharedIds };
    if (condition) where.condition = condition;
    if (sellerId) where.sellerId = sellerId;
    if (modelId) {
      where.compatibleModels = { some: { carModelId: modelId } };
    }
    if (region) {
      const cleanRegion = region.replace(/ viloyati| shahar/gi, '').trim();
      where.seller = {
        OR: [
          { region: { contains: cleanRegion, mode: 'insensitive' } },
          { marketAddress: { contains: cleanRegion, mode: 'insensitive' } },
        ],
      };
    }

    const userCoords =
      !isNaN(latParam) && !isNaN(lngParam) ? { lat: latParam, lng: lngParam } : null;

    const [total, items] = await Promise.all([
      prisma.listing.count({ where }),
      prisma.listing.findMany({
        where,
        take: limit,
        skip: offset,
        include: {
          seller: {
            select: {
              id: true,
              name: true,
              region: true,
              phone: true,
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
                select: { id: true, name: true, brand: { select: { name: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const orderedItems = sharedIds.length
      ? sharedIds.map((id) => items.find((entry) => entry.id === id)).filter((entry): entry is (typeof items)[number] => Boolean(entry))
      : items;

    const listings = orderedItems.map((item) => {
      let lat = item.seller.latitude ? Number(item.seller.latitude) : null;
      let lng = item.seller.longitude ? Number(item.seller.longitude) : null;

      if ((lat === null || lng === null) && (item.seller.marketAddress || item.seller.region)) {
        const parsed = parseCoordinatesFromInput(
          item.seller.locationUrl,
          item.seller.marketAddress || item.seller.region
        );
        if (parsed) {
          lat = parsed.lat;
          lng = parsed.lng;
        }
      }

      let distanceKm: number | null = null;
      if (userCoords && lat !== null && lng !== null) {
        distanceKm = calculateDistanceKm(userCoords.lat, userCoords.lng, lat, lng);
      }

      return {
        id: item.id,
        title: item.title,
        normalizedTitle: item.normalizedTitle,
        oemNumber: item.oemNumber,
        category: item.category,
        condition: item.condition,
        origin: item.origin,
        priceUsd: Number(item.priceUsd),
        priceUzs: Number(item.priceUzs),
        currency: item.currency,
        images: item.images,
        status: item.status,
        region: item.seller.region,
        sellerId: item.sellerId,
        sellerName: item.seller.name,
        storeName: item.seller.storeName,
        marketAddress: item.seller.marketAddress,
        marketName: item.seller.marketName,
        marketRow: item.seller.marketRow,
        shopNumber: item.seller.shopNumber,
        locationUrl: item.seller.locationUrl,
        latitude: lat,
        longitude: lng,
        distanceKm,
        isVerified: item.seller.isVerified,
        contactClicks: item.contactClicks,
        carBrands: Array.from(new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))),
        carModels: item.compatibleModels.map((cm) => cm.carModel.name),
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
        sellerLastActiveAt: item.seller.updatedAt.toISOString(),
      };
    });

    if (userCoords) {
      listings.sort((a, b) => {
        const distA = a.distanceKm ?? 999999;
        const distB = b.distanceKm ?? 999999;
        return distA - distB;
      });
    }

    return NextResponse.json({ listings, total });
  } catch (error) {
    console.error('Listings GET error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;
    if (userRole !== 'SELLER' && userRole !== 'ADMIN') {
      return NextResponse.json({ error: 'Faqat sotuvchilar e‘lon yarata oladi' }, { status: 403 });
    }

    const tooLarge = checkContentLengthLimit(req, 512 * 1024, 'So‘rov hajmi juda katta.');
    if (tooLarge) return tooLarge;

    const sellerId = session.user.id;
    const body = await req.json().catch(() => null);
    const parsed = CreateListingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ma’lumotlar noto‘g‘ri kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      title,
      oemNumber,
      category,
      condition,
      origin,
      currency,
      price,
      description,
      carModelIds,
      images,
    } = parsed.data;

    // 1. Fetch User and SystemConfig
    const [user, config] = await Promise.all([
      prisma.user.findUnique({ where: { id: sellerId } }),
      prisma.systemConfig.findUnique({ where: { id: 'singleton' } }),
    ]);

    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
    }

    const effectiveConfig = config || {
      freeListingLimit: 20,
      chargeMode: 'FREE',
      fixedFeeAmount: 5000,
      percentageRate: 2.0,
      usdToUzsRate: 12800.0,
    };

    const rate = Number(effectiveConfig.usdToUzsRate);
    const numericPrice = typeof price === 'number' ? price : parseFloat(price);
    if (isNaN(numericPrice) || numericPrice <= 0) {
      return NextResponse.json({ error: 'Narx musbat son bo‘lishi kerak' }, { status: 400 });
    }

    // Compute dual prices
    let priceUsd: number;
    let priceUzs: number;

    if (currency === 'USD') {
      priceUsd = numericPrice;
      priceUzs = Math.round(numericPrice * rate);
    } else {
      priceUzs = numericPrice;
      priceUsd = Math.round((numericPrice / rate) * 100) / 100;
    }

    // 2. Billing & monetization calculation
    const isFree =
      user.freeQuotaUsed < effectiveConfig.freeListingLimit ||
      effectiveConfig.chargeMode === 'FREE';

    let feeToDeduct = 0;
    if (!isFree) {
      if (effectiveConfig.chargeMode === 'FIXED_FEE') {
        feeToDeduct = Number(effectiveConfig.fixedFeeAmount);
      } else if (effectiveConfig.chargeMode === 'PERCENTAGE') {
        feeToDeduct = Math.round(priceUzs * (Number(effectiveConfig.percentageRate) / 100));
      }
    }

    const listingStatus = 'ACTIVE';

    // 3. Database transaction with atomic balance check
    let listing;
    try {
      listing = await prisma.$transaction(async (tx) => {
        // Deduct fee or increment freeQuotaUsed
        if (listingStatus === 'ACTIVE') {
          if (isFree) {
            await tx.user.update({
              where: { id: sellerId },
              data: { freeQuotaUsed: { increment: 1 } },
            });
          } else if (feeToDeduct > 0) {
            const balanceUpdate = await tx.user.updateMany({
              where: {
                id: sellerId,
                walletBalance: { gte: feeToDeduct },
              },
              data: {
                walletBalance: { decrement: feeToDeduct },
              },
            });

            if (balanceUpdate.count === 0) {
              throw new Error('INSUFFICIENT_FUNDS');
            }

            await tx.walletTransaction.create({
              data: {
                userId: sellerId,
                amount: feeToDeduct,
                type: 'LISTING_FEE',
                status: 'COMPLETED',
              },
            });
          }
        }

      // Create Listing
      const newListing = await tx.listing.create({
        data: {
          sellerId,
          title,
          normalizedTitle: title.toLowerCase(),
          oemNumber: oemNumber || null,
          category: category || null,
          condition: condition || 'NEW',
          origin: origin || null,
          priceUsd,
          priceUzs,
          currency: currency || 'UZS',
          description: description || null,
          images: Array.isArray(images) ? images : [],
          status: listingStatus,
          compatibleModels: {
            create: carModelIds.map((modelId: string) => ({
              carModelId: modelId,
            })),
          },
        },
        include: {
          compatibleModels: {
            include: {
              carModel: {
                select: { id: true, name: true, brand: { select: { name: true } } },
              },
            },
          },
        },
      });

      return newListing;
    });
    } catch (txError: any) {
      if (txError.message === 'INSUFFICIENT_FUNDS') {
        const freshUser = await prisma.user.findUnique({
          where: { id: sellerId },
          select: { walletBalance: true },
        });
        return NextResponse.json(
          {
            error: 'Balansingizda mablag‘ yetarli emas. E‘lon joylashtirish uchun hamyonni to‘ldiring.',
            requiredFee: feeToDeduct,
            currentBalance: Number(freshUser?.walletBalance || 0),
            topUpUrl: '/seller/wallet',
          },
          { status: 402 }
        );
      }
      throw txError;
    }

    // 4. Index to Meilisearch if ACTIVE
    if (listing.status === 'ACTIVE') {
      const carBrands = Array.from(
        new Set(listing.compatibleModels.map((cm) => cm.carModel.brand.name))
      );
      const carModels = listing.compatibleModels.map((cm) => cm.carModel.name);

      await indexListing({
        id: listing.id,
        title: listing.title,
        normalizedTitle: listing.normalizedTitle,
        description: listing.description,
        oemNumber: listing.oemNumber,
        category: listing.category,
        condition: listing.condition,
        origin: listing.origin,
        priceUsd: Number(listing.priceUsd),
        priceUzs: Number(listing.priceUzs),
        currency: listing.currency,
        images: listing.images,
        status: listing.status,
        region: user.region,
        sellerId: user.id,
        sellerName: user.name,
        carBrands,
        carModels,
        carModelIds,
        createdAt: listing.createdAt.getTime(),
      });
    }

    return NextResponse.json({
      success: true,
      listingId: listing.id,
      status: listing.status,
      feeDeducted: feeToDeduct,
      message:
        listing.status === 'ACTIVE'
          ? 'E‘lon muvaffaqiyatli chop etildi!'
          : 'Mablag‘ yetarli emasligi sababli e‘lon qoralama sifatida saqlandi',
    });
  } catch (error) {
    console.error('Create listing error:', error);
    return NextResponse.json({ error: 'E‘lon yaratishda server xatosi' }, { status: 500 });
  }
}

