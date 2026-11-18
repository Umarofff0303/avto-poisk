import { Prisma } from '@prisma/client';

export const listingInclude = {
  seller: { select: {
    id: true, name: true, region: true,
    sellerApplications: {
      where: { status: 'APPROVED' as const }, orderBy: { reviewedAt: 'desc' as const }, take: 1,
      select: { storeName: true, address: true },
    },
  } },
  compatibleModels: { include: { carModel: { select: { id: true, name: true, years: true, brand: { select: { name: true } } } } } },
} satisfies Prisma.ListingInclude;

export type CatalogListing = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

export function serializeListing(item: CatalogListing) {
  const store = item.seller.sellerApplications[0];
  return {
    id: item.id, title: item.title, normalizedTitle: item.normalizedTitle,
    description: item.description, oemNumber: item.oemNumber, category: item.category,
    condition: item.condition, priceUsd: Number(item.priceUsd), priceUzs: Number(item.priceUzs),
    currency: item.currency, images: item.images, status: item.status,
    region: item.seller.region, location: store?.address || null,
    sellerId: item.sellerId, sellerName: store?.storeName || item.seller.name,
    deliveryAvailable: item.deliveryAvailable, deliveryDetails: item.deliveryDetails,
    contactClicks: item.contactClicks,
    carBrands: Array.from(new Set(item.compatibleModels.map(cm => cm.carModel.brand.name))),
    carModels: item.compatibleModels.map(cm => cm.carModel.name),
    carModelIds: item.compatibleModels.map(cm => cm.carModelId),
    createdAt: item.createdAt.getTime(), updatedAt: item.updatedAt.toISOString(),
  };
}
