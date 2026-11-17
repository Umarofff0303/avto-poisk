import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const sessionRole = (session.user as any)?.role;
    if (sessionRole !== 'SELLER' && sessionRole !== 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Faqat tasdiqlangan sotuvchilar e’lon yarata oladi. Iltimos, sotuvchi sifatida ariza topshiring.',
          requiresApplication: true,
          redirectTo: '/seller/register',
        },
        { status: 403 }
      );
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

    // Role verification (Broken Access Control fix)
    if (user.role !== 'SELLER' && user.role !== 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Faqat tasdiqlangan sotuvchilar e’lon yarata oladi. Iltimos, sotuvchi sifatida ariza topshiring.',
          requiresApplication: true,
          redirectTo: '/seller/register',
        },
        { status: 403 }
      );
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

    // 3. Database transaction with ATOMIC balance check to prevent race conditions
    let listing;
    try {
      listing = await prisma.$transaction(async (tx) => {
        // Deduct fee or increment freeQuotaUsed atomically
        if (isFree) {
          if (effectiveConfig.chargeMode !== 'FREE') {
            const quotaUpdate = await tx.user.updateMany({
              where: {
                id: sellerId,
                freeQuotaUsed: { lt: effectiveConfig.freeListingLimit },
              },
              data: { freeQuotaUsed: { increment: 1 } },
            });

            if (quotaUpdate.count === 0) {
              throw new Error('FREE_QUOTA_EXHAUSTED');
            }
          } else {
            await tx.user.update({
              where: { id: sellerId },
              data: { freeQuotaUsed: { increment: 1 } },
            });
          }
        } else if (feeToDeduct > 0) {
          // Atomic condition: UPDATE "User" ... WHERE id = $1 AND walletBalance >= feeToDeduct
          // Prevents race conditions when concurrent requests arrive simultaneously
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
            status: 'ACTIVE',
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
      if (txError.message === 'INSUFFICIENT_FUNDS' || txError.message === 'FREE_QUOTA_EXHAUSTED') {
        const freshUser = await prisma.user.findUnique({
          where: { id: sellerId },
          select: { walletBalance: true },
        });
        return NextResponse.json(
          {
            error:
              'E‘lon joylashtirish uchun hamyoningizda mablag‘ yetarli emas. Iltimos, hamyonni to‘ldiring.',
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

