import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const modelId = searchParams.get('modelId');
    const condition = searchParams.get('condition');
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const where: any = { status: 'ACTIVE' };
    if (condition) where.condition = condition;
    if (modelId) {
      where.compatibleModels = { some: { carModelId: modelId } };
    }

    const [total, items] = await Promise.all([
      prisma.listing.count({ where }),
      prisma.listing.findMany({
        where,
        take: limit,
        skip: offset,
        include: {
          seller: { select: { id: true, name: true, region: true, phone: true } },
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

    const listings = items.map((item) => ({
      id: item.id,
      title: item.title,
      normalizedTitle: item.normalizedTitle,
      oemNumber: item.oemNumber,
      category: item.category,
      condition: item.condition,
      priceUsd: Number(item.priceUsd),
      priceUzs: Number(item.priceUzs),
      currency: item.currency,
      images: item.images,
      status: item.status,
      region: item.seller.region,
      sellerId: item.sellerId,
      sellerName: item.seller.name,
      contactClicks: item.contactClicks,
      carBrands: Array.from(new Set(item.compatibleModels.map((cm) => cm.carModel.brand.name))),
      carModels: item.compatibleModels.map((cm) => cm.carModel.name),
      createdAt: item.createdAt.toISOString(),
    }));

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

    const sellerId = session.user.id;
    const body = await req.json();
    const {
      title,
      oemNumber,
      category,
      condition,
      currency,
      price,
      description,
      carModelIds,
      images,
    } = body;

    if (!title || !price || !Array.isArray(carModelIds) || carModelIds.length === 0) {
      return NextResponse.json({ error: 'Majburiy maydonlar to‘liq kiritilmadi' }, { status: 400 });
    }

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
    const numericPrice = parseFloat(price);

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

    const currentBalance = Number(user.walletBalance);
    const hasEnoughBalance = currentBalance >= feeToDeduct;

    // If fee required but insufficient balance -> save as DRAFT
    const listingStatus = isFree || hasEnoughBalance ? 'ACTIVE' : 'DRAFT';

    // 3. Database transaction
    const listing = await prisma.$transaction(async (tx) => {
      // Deduct fee or increment freeQuotaUsed
      if (listingStatus === 'ACTIVE') {
        if (isFree) {
          await tx.user.update({
            where: { id: sellerId },
            data: { freeQuotaUsed: { increment: 1 } },
          });
        } else if (feeToDeduct > 0) {
          await tx.user.update({
            where: { id: sellerId },
            data: { walletBalance: { decrement: feeToDeduct } },
          });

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

