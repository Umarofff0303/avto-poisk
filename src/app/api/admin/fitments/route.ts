import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const FitmentUpdate = z.object({
  listingId: z.string().min(1).max(100), carModelId: z.string().min(1).max(100),
  status: z.enum(['CONFIRMED', 'INCOMPATIBLE']),
  yearFrom: z.number().int().min(1950).max(2100).nullable().optional(),
  yearTo: z.number().int().min(1950).max(2100).nullable().optional(),
  engineCodes: z.array(z.string().trim().min(1).max(30)).max(30).default([]),
  bodyStyles: z.array(z.string().trim().min(1).max(30)).max(30).default([]),
  source: z.string().url().max(500).refine(value => {
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }),
}).refine(value => !value.yearFrom || !value.yearTo || value.yearFrom <= value.yearTo, { message: 'Yil oralig‘i noto‘g‘ri.' });

async function adminId() {
  const session = await auth();
  return session?.user?.id && session.user.role === 'ADMIN' ? session.user.id : null;
}

export async function GET() {
  if (!await adminId()) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  try {
    const rows = await prisma.listingCarModel.findMany({
      where: { status: 'UNKNOWN', listing: { status: 'ACTIVE' } }, take: 100,
      orderBy: { listing: { createdAt: 'desc' } },
      include: { listing: { select: { id: true, title: true, seller: { select: { storeName: true, name: true } } } }, carModel: { select: { id: true, name: true, brand: { select: { name: true } } } } },
    });
    return NextResponse.json({ items: rows.map(row => ({ listingId: row.listingId, carModelId: row.carModelId, title: row.listing.title, seller: row.listing.seller.storeName || row.listing.seller.name || 'Sotuvchi', model: `${row.carModel.brand.name} ${row.carModel.name}` })) });
  } catch {
    return NextResponse.json({ error: 'FITMENTS_UNAVAILABLE' }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest) {
  const userId = await adminId();
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  const parsed = FitmentUpdate.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Moslik ma’lumoti noto‘g‘ri.' }, { status: 422 });
  try {
    const { listingId, carModelId, ...data } = parsed.data;
    const result = await prisma.listingCarModel.updateMany({
      where: { listingId, carModelId },
      data: { ...data, verifiedAt: new Date(), verifiedById: userId },
    });
    if (!result.count) return NextResponse.json({ error: 'FITMENT_NOT_FOUND' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'FITMENT_UPDATE_FAILED' }, { status: 503 });
  }
}
