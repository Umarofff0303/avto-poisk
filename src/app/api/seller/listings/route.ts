import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { indexListing } from '@/lib/meilisearch';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { listingInclude, serializeListing } from '@/lib/listing-data';

const ListingImageUrl = z.string().max(2048).refine(value => {
  if (value.startsWith('/uploads/')) return true;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
});

const ListingInput = z.object({
  title: z.string().trim().min(2).max(200),
  oemNumber: z.string().trim().max(100).nullable().optional(),
  category: z.string().trim().max(80).nullable().optional(),
  condition: z.enum(['NEW', 'USED', 'ORIGINAL', 'ANALOG']).default('NEW'),
  origin: z.enum(['ORIGINAL', 'ANALOG']).nullable().optional(),
  currency: z.enum(['UZS', 'USD']).default('UZS'),
  quantity: z.number().int().min(1).max(2147483647).optional(),
  price: z.coerce.number().finite().positive(),
  description: z.string().max(4000).nullable().optional(),
  carModelIds: z.array(z.string().min(1).max(100)).min(1).max(20),
  images: z.array(ListingImageUrl).max(10).default([]),
  deliveryAvailable: z.boolean().default(false),
  deliveryDetails: z.string().trim().max(160).nullable().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Avval tizimga kiring.' }, { status: 401 });
    const seller = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
    if (!seller || !['SELLER', 'ADMIN'].includes(seller.role)) return NextResponse.json({ error: 'FORBIDDEN', message: 'Sotuvchi sifatida tasdiqlanishingiz kerak.' }, { status: 403 });
    if (req.nextUrl.searchParams.get('summary') === '1') {
      const where = { sellerId: session.user.id };
      const [counts, missingImage, listings] = await Promise.all([
        prisma.listing.groupBy({ by: ['status'], where, _count: true }),
        prisma.listing.count({ where: { ...where, images: { isEmpty: true } } }),
        prisma.listing.findMany({ where, take: 5, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: { id: true, title: true, oemNumber: true, status: true, priceUzs: true, priceUsd: true, currency: true } }),
      ]);
      return NextResponse.json({
        active: counts.find(row => row.status === 'ACTIVE')?._count ?? 0,
        drafts: counts.find(row => row.status === 'DRAFT')?._count ?? 0,
        missingImage, listings: listings.map(row => ({ ...row, priceUzs: Number(row.priceUzs), priceUsd: Number(row.priceUsd) })),
      });
    }
    const parsed = z.object({
      missingImage: z.enum(['1', '0']).optional(),
      q: z.string().max(200).default(''),
      status: z.enum(['all', 'ACTIVE', 'SOLD', 'DRAFT']).default('all'),
      page: z.coerce.number().int().min(1).max(10000).default(1),
    }).safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT', message: 'Filtrlar noto‘g‘ri.' }, { status: 400 });
    const { q, status, page } = parsed.data;
    const where: Prisma.ListingWhereInput = { sellerId: session.user.id,
      ...(parsed.data.missingImage === '1' ? { images: { isEmpty: true } } : {}),
      ...(status !== 'all' ? { status } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { oemNumber: { contains: q, mode: 'insensitive' } }] } : {}),
    };
    const [total, items] = await Promise.all([
      prisma.listing.count({ where }),
      prisma.listing.findMany({ where, include: listingInclude, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * 40, take: 40 }),
    ]);
    return NextResponse.json({ listings: items.map(item => ({ ...serializeListing(item), quantity: item.quantity })), total, page, pageSize: 40 });
  } catch (error) {
    console.error('[Seller listings]', error);
    return NextResponse.json({ error: 'LOAD_FAILED', message: 'E’lonlarni yuklab bo‘lmadi.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const sessionRole = session.user.role;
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
    const input = ListingInput.safeParse(await req.json().catch(() => null));
    if (!input.success) return NextResponse.json({ error: 'INVALID_LISTING', message: input.error.issues[0]?.message || 'E’lon ma’lumoti noto‘g‘ri.' }, { status: 400 });
    const { title, oemNumber, category, currency, price, description, carModelIds, images, deliveryAvailable, deliveryDetails } = input.data;
    const legacyCondition = input.data.condition;
    const condition = legacyCondition === 'USED' ? 'USED' : 'NEW';
    const origin = input.data.origin || (legacyCondition === 'ORIGINAL' || legacyCondition === 'ANALOG' ? legacyCondition : null);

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

    // 2. Duplicate listing spam prevention
    // Disallow the same seller from repeatedly publishing duplicate ACTIVE listings with identical normalized title and OEM
    const normalizedTitle = title.trim().toLowerCase();
    const cleanOem = typeof oemNumber === 'string' && oemNumber.trim() ? oemNumber.trim() : null;

    const duplicateCondition: Prisma.ListingWhereInput = {
      sellerId,
      status: 'ACTIVE',
      normalizedTitle,
      ...(cleanOem ? { oemNumber: { equals: cleanOem, mode: 'insensitive' } } : {}),
    };

    const existingActiveListing = await prisma.listing.findFirst({
      where: duplicateCondition,
      select: { id: true, title: true, oemNumber: true },
    });

    if (existingActiveListing) {
      return NextResponse.json(
        {
          error: 'DUPLICATE_LISTING',
          message: `Sizda ushbu nom ${cleanOem ? `va OEM (${cleanOem})` : ''} bilan faol e’lon allaqachon mavjud. Iltimos, mavjud e’lonni tahrirlang yoki narxini o‘zgartiring.`,
          existingListingId: existingActiveListing.id,
        },
        { status: 409 }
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
    const numericPrice = price;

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
            origin,
            quantity: input.data.quantity,
            priceUsd,
            priceUzs,
            currency: currency || 'UZS',
            description: description || null,
            images: Array.isArray(images) ? images : [],
            deliveryAvailable,
            deliveryDetails: deliveryDetails || null,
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

