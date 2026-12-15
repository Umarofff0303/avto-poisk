import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const ListingInput = z.object({
  sellerId: z.string().min(1),
  title: z.string().trim().min(3).max(180),
  oemNumber: z.string().trim().max(80).optional(),
  category: z.string().trim().max(80).optional(),
  condition: z.enum(['NEW', 'USED']).default('NEW'),
  priceUzs: z.coerce.number().positive().max(1_000_000_000_000),
  description: z.string().trim().max(5000).optional(),
});

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Ruxsat berilmagan.' }, { status: 403 });
  try {
    const listings = await prisma.listing.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, title: true, priceUzs: true, priceUsd: true, status: true, createdAt: true,
        seller: { select: { name: true, storeName: true } },
      },
    });
    return NextResponse.json({ listings: listings.map((listing) => ({
      id: listing.id,
      title: listing.title,
      priceUzs: Number(listing.priceUzs),
      priceUsd: Number(listing.priceUsd),
      status: listing.status,
      createdAt: listing.createdAt.toISOString(),
      sellerName: listing.seller.storeName || listing.seller.name || 'Sotuvchi',
    })) });
  } catch (error) {
    console.error('Admin listing preview load error:', error);
    return NextResponse.json({ error: 'E’lonlarni yuklab bo‘lmadi.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Ruxsat berilmagan.' }, { status: 403 });
  const input = ListingInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'E’lon ma’lumotlarini tekshiring.' }, { status: 400 });
  const seller = await prisma.user.findUnique({ where: { id: input.data.sellerId }, select: { id: true, role: true } });
  if (!seller || seller.role !== 'SELLER') return NextResponse.json({ error: 'Sotuvchi hisobi topilmadi.' }, { status: 404 });
  const rate = Number((await prisma.systemConfig.findUnique({ where: { id: 'singleton' }, select: { usdToUzsRate: true } }))?.usdToUzsRate || 12800);
  const listing = await prisma.listing.create({
    data: {
      sellerId: seller.id,
      title: input.data.title,
      normalizedTitle: input.data.title.toLocaleLowerCase(),
      oemNumber: input.data.oemNumber || null,
      category: input.data.category || null,
      condition: input.data.condition,
      priceUzs: input.data.priceUzs,
      priceUsd: Math.round((input.data.priceUzs / rate) * 100) / 100,
      currency: 'UZS',
      description: input.data.description || null,
      status: 'ACTIVE',
    },
    select: { id: true, title: true },
  });
  return NextResponse.json({ item: listing }, { status: 201 });
}

const StatusInput = z.object({
  listingId: z.string().min(1),
  status: z.enum(['ACTIVE', 'DRAFT', 'SOLD', 'REJECTED', 'INACTIVE']),
});

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') return NextResponse.json({ error: 'Ruxsat berilmagan.' }, { status: 403 });
  const input = StatusInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: 'E’lon holati noto‘g‘ri.' }, { status: 400 });
  const result = await prisma.listing.updateMany({
    where: { id: input.data.listingId, ...(input.data.status === 'ACTIVE' ? { OR: [{ quantity: null }, { quantity: { gt: 0 } }] } : {}) },
    data: { status: input.data.status, ...(input.data.status === 'SOLD' ? { quantity: 0 } : {}) },
  });
  if (!result.count && input.data.status === 'ACTIVE' && await prisma.listing.count({ where: { id: input.data.listingId, quantity: 0 } })) {
    return NextResponse.json({ error: 'Avval mahsulot qoldig‘ini kiriting.' }, { status: 409 });
  }
  if (!result.count) return NextResponse.json({ error: 'E’lon topilmadi.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
