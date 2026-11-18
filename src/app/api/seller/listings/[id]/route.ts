import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ListingStatus } from '@prisma/client';
import { ListingUpdateSchema, calculateListingPrices, isValidExchangeRate } from '@/lib/listing-update';
import { listingInclude, serializeListing } from '@/lib/listing-data';
import { indexListing } from '@/lib/meilisearch';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Avval tizimga kiring.' }, { status: 401 });
    const sellerId = session.user.id;
    const seller = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
    if (!seller || !['SELLER', 'ADMIN'].includes(seller.role)) return NextResponse.json({ error: 'FORBIDDEN', message: 'Faqat tasdiqlangan sotuvchilar uchun.' }, { status: 403 });
    const parsed = ListingUpdateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT', message: parsed.error.issues[0].message }, { status: 400 });
    const { id } = await params;
    const data = parsed.data;
    const result = await prisma.$transaction(async tx => {
      const current = await tx.listing.findFirst({ where: { id, sellerId } });
      if (!current) return { error: 'NOT_FOUND', status: 404, message: 'E’lon topilmadi.' } as const;
      if (!['ACTIVE', 'SOLD', 'DRAFT'].includes(current.status)) return { error: 'MODERATED', status: 409, message: 'Ushbu e’lonni jadvalda tahrirlab bo‘lmaydi.' } as const;

      // Handle updating compatible models
      if (data.carModelIds && data.carModelIds.length > 0) {
        if (tx.carModel) {
          const models = await tx.carModel.findMany({
            where: { id: { in: data.carModelIds } },
            select: { id: true },
          });
          if (models.length !== data.carModelIds.length) {
            return { error: 'INVALID_MODEL', status: 400, message: 'Tanlangan modellardan biri bazada topilmadi.' } as const;
          }
        }
        if (tx.listingCarModel) {
          await tx.listingCarModel.deleteMany({ where: { listingId: id } });
          await tx.listingCarModel.createMany({
            data: data.carModelIds.map(mId => ({ listingId: id, carModelId: mId })),
          });
        }
      }

      // Check model requirement when activating
      if (data.status === 'ACTIVE' && (!data.carModelIds || data.carModelIds.length === 0)) {
        const modelCount = tx.listingCarModel
          ? await tx.listingCarModel.count({ where: { listingId: id } })
          : 1;
        if (modelCount === 0) {
          return { error: 'MODEL_REQUIRED', status: 400, message: 'Faollashtirish uchun kamida bitta avtomobil modeli tanlanishi shart.' } as const;
        }
      }

      let prices = {};
      if (data.price !== undefined && data.currency) {
        const config = await tx.systemConfig.findUnique({ where: { id: 'singleton' } });
        if (!config || !isValidExchangeRate(config.usdToUzsRate)) return { error: 'RATE_UNAVAILABLE', status: 503, message: 'Valyuta kursi topilmadi. Keyinroq urinib ko‘ring.' } as const;
        prices = calculateListingPrices(data.price, data.currency, config.usdToUzsRate);
      }

      const validStatuses: ListingStatus[] =
        current.status === 'DRAFT'
          ? [ListingStatus.DRAFT]
          : [ListingStatus.ACTIVE, ListingStatus.SOLD];
      const update = await tx.listing.updateMany({
        where: { id, sellerId, updatedAt: new Date(data.updatedAt), status: { in: validStatuses } },
        data: {
          ...prices,
          ...(data.currency ? { currency: data.currency } : {}),
          ...(data.status ? { status: data.status } : {}),
          ...(data.deliveryAvailable !== undefined ? { deliveryAvailable: data.deliveryAvailable } : {}),
          ...(data.deliveryDetails !== undefined ? { deliveryDetails: data.deliveryDetails } : {}),
        },
      });
      if (update.count !== 1) return { error: 'CONFLICT', status: 409, message: 'E’lon boshqa oynada o‘zgargan. Jadvalni yangilang.' } as const;
      const listing = await tx.listing.findUniqueOrThrow({ where: { id }, include: listingInclude });
      return { listing: serializeListing(listing) };
    });
    if ('error' in result) return NextResponse.json({ error: result.error, message: result.message }, { status: result.status });
    // Index SOLD as well: the public ACTIVE filter removes unavailable stock.
    const indexed = await indexListing(result.listing);
    return NextResponse.json({ listing: result.listing, searchSyncPending: !indexed });
  } catch (error) {
    console.error('[Seller listing update]', error);
    return NextResponse.json({ error: 'UPDATE_FAILED', message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }, { status: 500 });
  }
}
