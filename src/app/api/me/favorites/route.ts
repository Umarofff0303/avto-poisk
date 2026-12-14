import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { listingInclude, serializeListing } from '@/lib/listing-data';

const FavoriteInput = z.object({ listingId: z.string().min(1).max(100) });

async function authenticatedUser() {
  const session = await auth();
  return session?.user?.id ? session.user.id : null;
}

export async function GET() {
  const userId = await authenticatedUser();
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  try {
    const records = await prisma.favorite.findMany({
      where: { userId, listing: { status: 'ACTIVE' } },
      include: { listing: { include: listingInclude } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({ items: records.map(record => ({ ...serializeListing(record.listing), savedAt: record.createdAt.toISOString() })) });
  } catch {
    return NextResponse.json({ error: 'FAVORITES_UNAVAILABLE', message: 'Saqlanganlar yuklanmadi.' }, { status: 503 });
  }
}

export async function PUT(req: NextRequest) {
  const userId = await authenticatedUser();
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  const limit = await checkRateLimit(`ratelimit:favorites:${userId}`, 120, 3600);
  if (!limit.allowed) return NextResponse.json({ error: 'RATE_LIMITED', message: 'Qayta urinib ko‘ring.' }, { status: 429 });
  const parsed = FavoriteInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_FAVORITE', message: 'E’lon identifikatori noto‘g‘ri.' }, { status: 422 });

  try {
    const listing = await prisma.listing.findFirst({ where: { id: parsed.data.listingId, status: 'ACTIVE' }, select: { id: true } });
    if (!listing) return NextResponse.json({ error: 'LISTING_NOT_FOUND', message: 'Faol e’lon topilmadi.' }, { status: 404 });
    const favorite = await prisma.favorite.upsert({
      where: { userId_listingId: { userId, listingId: listing.id } },
      create: { userId, listingId: listing.id },
      update: {},
      select: { id: true, listingId: true },
    });
    return NextResponse.json({ favorite });
  } catch {
    return NextResponse.json({ error: 'FAVORITE_SAVE_FAILED', message: 'Saqlash amalga oshmadi.' }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  const userId = await authenticatedUser();
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  const parsed = FavoriteInput.partial().safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_FAVORITE', message: 'E’lon identifikatori noto‘g‘ri.' }, { status: 422 });
  try {
    await prisma.favorite.deleteMany({ where: { userId, ...(parsed.data.listingId ? { listingId: parsed.data.listingId } : {}) } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'FAVORITE_REMOVE_FAILED', message: 'Saqlangan detal olib tashlanmadi.' }, { status: 503 });
  }
}
