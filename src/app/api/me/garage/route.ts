import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

const GarageInput = z.object({
  carModelId: z.string().min(1).max(100),
  year: z.number().int().min(1950).max(2100).nullable().optional(),
  isActive: z.boolean().default(true),
});

const garageInclude = { carModel: { include: { brand: { select: { id: true, name: true } } } } } as const;

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  try {
    const items = await prisma.garageEntry.findMany({ where: { userId }, include: garageInclude, orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }] });
    return NextResponse.json({ items: items.map(item => ({ id: item.id, modelId: item.carModelId, modelName: item.carModel.name, brandId: item.carModel.brand.id, brandName: item.carModel.brand.name, year: item.year, isActive: item.isActive })) });
  } catch {
    return NextResponse.json({ error: 'GARAGE_UNAVAILABLE', message: 'Garaj yuklanmadi.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  const limit = await checkRateLimit(`ratelimit:garage:${userId}`, 60, 3600);
  if (!limit.allowed) return NextResponse.json({ error: 'RATE_LIMITED', message: 'Garaj amallari limiti oshdi.' }, { status: 429 });
  const parsed = GarageInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_GARAGE_ENTRY', message: 'Avtomobil ma’lumoti noto‘g‘ri.' }, { status: 422 });

  try {
    const model = await prisma.carModel.findUnique({ where: { id: parsed.data.carModelId }, select: { id: true } });
    if (!model) return NextResponse.json({ error: 'MODEL_NOT_FOUND', message: 'Avtomobil modeli topilmadi.' }, { status: 404 });
    const item = await prisma.$transaction(async tx => {
      if (parsed.data.isActive) await tx.garageEntry.updateMany({ where: { userId }, data: { isActive: false } });
      const existing = await tx.garageEntry.findFirst({ where: { userId, carModelId: parsed.data.carModelId, year: parsed.data.year ?? null } });
      if (existing) return tx.garageEntry.update({ where: { id: existing.id }, data: { isActive: parsed.data.isActive }, include: garageInclude });
      return tx.garageEntry.create({ data: { userId, carModelId: parsed.data.carModelId, year: parsed.data.year ?? null, isActive: parsed.data.isActive }, include: garageInclude });
    });
    return NextResponse.json({ item: { id: item.id, modelId: item.carModelId, modelName: item.carModel.name, brandId: item.carModel.brand.id, brandName: item.carModel.brand.name, year: item.year, isActive: item.isActive } });
  } catch {
    return NextResponse.json({ error: 'GARAGE_SAVE_FAILED', message: 'Avtomobilni garajga qo‘shib bo‘lmadi.' }, { status: 503 });
  }
}
