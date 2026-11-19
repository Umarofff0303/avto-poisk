import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import ListingDetailView from './ListingDetailView';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        compatibleModels: {
          include: { carModel: { include: { brand: true } } },
        },
        seller: {
          select: { name: true, storeName: true, region: true },
        },
      },
    });

    if (!listing) {
      return {
        title: 'E‘lon topilmadi — AvtoPoisk',
        description: 'Ushbu ehtiyot qism mavjud emas yoki o‘chirilgan.',
      };
    }

    const priceText = `${new Intl.NumberFormat('uz-UZ').format(Number(listing.priceUzs))} so‘m ($${Number(listing.priceUsd)})`;
    const title = `${listing.title} — ${priceText} | AvtoPoisk`;
    const carList = listing.compatibleModels
      .map((cm) => `${cm.carModel.brand.name} ${cm.carModel.name}`)
      .join(', ');
    const sellerTitle = listing.seller.storeName || listing.seller.name;
    const description = `${listing.title} (${priceText}). ${
      carList ? `Mos mashinalar: ${carList}. ` : ''
    }Sotuvchi: ${sellerTitle} (${listing.seller.region || "O'zbekiston"}).`;
    const ogImage = listing.images[0] || '/icons/icon-512x512.png';

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: [{ url: ogImage, alt: listing.title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogImage],
      },
    };
  } catch {
    return {
      title: 'E‘lon — AvtoPoisk',
      description: 'AvtoPoisk ehtiyot qismlari platformasi.',
    };
  }
}

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListingDetailView listingId={id} />;
}
