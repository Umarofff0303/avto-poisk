import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const ImageInput = z.object({
  carModelId: z.string().min(1).max(100),
  imageUrl: z.string().url().max(2048).refine(value => new URL(value).protocol === 'https:'),
  sourceUrl: z.string().url().max(2048).refine(value => new URL(value).protocol === 'https:'),
  usageBasis: z.string().trim().min(10).max(1000),
  yearFrom: z.number().int().min(1950).max(2100).nullable().optional(),
  yearTo: z.number().int().min(1950).max(2100).nullable().optional(),
  bodyStyle: z.string().trim().max(40).optional(),
}).refine(value => !value.yearFrom || !value.yearTo || value.yearFrom <= value.yearTo, { message: 'Yil oralig‘i noto‘g‘ri.' });

async function adminId() {
  const session = await auth();
  return session?.user?.id && session.user.role === 'ADMIN' ? session.user.id : null;
}

export async function GET() {
  if (!await adminId()) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  try {
    const items = await prisma.vehicleImage.findMany({
      take: 100, orderBy: { createdAt: 'desc' },
      include: { carModel: { select: { name: true, brand: { select: { name: true } } } } },
    });
    return NextResponse.json({ items: items.map(item => ({ id: item.id, imageUrl: item.imageUrl, sourceUrl: item.sourceUrl, isVerified: item.isVerified, usageBasis: item.usageBasis, model: `${item.carModel.brand.name} ${item.carModel.name}` })) });
  } catch {
    return NextResponse.json({ error: 'VEHICLE_IMAGES_UNAVAILABLE' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const userId = await adminId();
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  const parsed = ImageInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Rasm ma’lumoti noto‘g‘ri.' }, { status: 422 });
  try {
    const item = await prisma.vehicleImage.create({
      data: { ...parsed.data, isVerified: true, verifiedAt: new Date(), verifiedById: userId },
      select: { id: true },
    });
    return NextResponse.json({ success: true, id: item.id });
  } catch {
    return NextResponse.json({ error: 'VEHICLE_IMAGE_SAVE_FAILED' }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!await adminId()) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  const parsed = z.object({ id: z.string().min(1).max(100) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_VEHICLE_IMAGE' }, { status: 422 });
  try {
    const result = await prisma.vehicleImage.deleteMany({ where: { id: parsed.data.id } });
    return result.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: 'VEHICLE_IMAGE_NOT_FOUND' }, { status: 404 });
  } catch {
    return NextResponse.json({ error: 'VEHICLE_IMAGE_DELETE_FAILED' }, { status: 503 });
  }
}
