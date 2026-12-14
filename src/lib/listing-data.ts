import { Prisma } from '@prisma/client';
import { calculateDistanceKm, parseCoordinatesFromInput } from '@/lib/geo-map';
import type { CoordinateSource } from '@/lib/coordinate-source';

export const listingInclude = {
  seller: { select: {
    id: true, name: true, phone: true, telegramUsername: true, region: true,
    storeName: true, marketName: true, marketRow: true, shopNumber: true,
    marketAddress: true, locationUrl: true, latitude: true, longitude: true, isVerified: true,
    updatedAt: true,
    sellerApplications: {
      where: { status: 'APPROVED' as const }, orderBy: { reviewedAt: 'desc' as const }, take: 1,
      select: { storeName: true, address: true, marketName: true, marketRow: true, shopNumber: true, locationUrl: true, latitude: true, longitude: true },
    },
    sellerReviews: { select: { rating: true } },
  } },
  compatibleModels: { include: { carModel: { select: { id: true, name: true, years: true, brand: { select: { name: true } } } } } },
} satisfies Prisma.ListingInclude;

export type CatalogListing = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

export function serializeListing(
  item: CatalogListing,
  userCoords?: unknown,
  fitmentModelId?: string | null,
) {
  const coords =
    userCoords && typeof userCoords === 'object' && 'lat' in userCoords
      ? (userCoords as { lat: number; lng: number })
      : null;
  const app = item.seller.sellerApplications[0];
  const storeName = item.seller.storeName || app?.storeName || item.seller.name;
  const marketAddress = item.seller.marketAddress || app?.address || null;
  const marketName = item.seller.marketName || app?.marketName || null;
  const marketRow = item.seller.marketRow || app?.marketRow || null;
  const shopNumber = item.seller.shopNumber || app?.shopNumber || null;
  const locationUrl = item.seller.locationUrl || app?.locationUrl || null;
  const reviews = item.seller.sellerReviews || [];
  const matchedFitment = fitmentModelId
    ? item.compatibleModels.find(model => model.carModelId === fitmentModelId)
    : undefined;

  const hasSellerPin = item.seller.latitude != null && item.seller.longitude != null;
  const hasApprovedApplicationPin = app?.latitude != null && app.longitude != null;
  let lat = hasSellerPin
    ? Number(item.seller.latitude)
    : hasApprovedApplicationPin ? Number(app.latitude) : null;
  let lng = hasSellerPin
    ? Number(item.seller.longitude)
    : hasApprovedApplicationPin ? Number(app.longitude) : null;
  let coordinateSource: CoordinateSource = hasSellerPin || hasApprovedApplicationPin
    ? 'exact_pin'
    : 'market_estimate';

  // If no explicit coordinates, attempt to resolve from address / market / region
  if ((lat === null || lng === null) && (locationUrl || marketAddress || item.seller.region)) {
    const parsed = parseCoordinatesFromInput(locationUrl, marketAddress || item.seller.region);
    if (parsed) {
      lat = parsed.lat;
      lng = parsed.lng;
      coordinateSource = ['direct', 'google_url', 'yandex_url'].includes(parsed.source)
        ? 'shared_map_link'
        : 'market_estimate';
    }
  }

  let distanceKm: number | null = null;
  if (coords && lat !== null && lng !== null) {
    distanceKm = calculateDistanceKm(coords.lat, coords.lng, lat, lng);
  }

  return {
    id: item.id,
    title: item.title,
    normalizedTitle: item.normalizedTitle,
    description: item.description,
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
    location: marketAddress,
    marketAddress,
    marketName,
    marketRow,
    shopNumber,
    locationUrl,
    latitude: lat,
    longitude: lng,
    coordinateSource,
    distanceKm,
    isVerified: item.seller.isVerified || false,
    sellerRating: reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : null,
    sellerReviewCount: reviews.length,
    sellerId: item.sellerId,
    sellerName: storeName,
    storeName,
    deliveryAvailable: item.deliveryAvailable,
    deliveryDetails: item.deliveryDetails,
    contactClicks: item.contactClicks,
    carBrands: Array.from(new Set(item.compatibleModels.map(cm => cm.carModel.brand.name))),
    carModels: item.compatibleModels.map(cm => cm.carModel.name),
    carModelIds: item.compatibleModels.map(cm => cm.carModelId),
    fitmentStatus: fitmentModelId ? matchedFitment ? matchedFitment.status === 'CONFIRMED' ? 'confirmed' : matchedFitment.status === 'INCOMPATIBLE' ? 'incompatible' : 'unknown' : 'incompatible' : 'not_selected',
    createdAt: item.createdAt ? item.createdAt.getTime() : Date.now(),
    updatedAt: item.updatedAt ? item.updatedAt.toISOString() : null,
    sellerLastActiveAt: item.seller.updatedAt ? item.seller.updatedAt.toISOString() : null,
  };
}
