import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

const ActiveInput = z.object({ isActive: z.boolean() });
const garageInclude = { carModel: { include: { brand: { select: { id: true, name: true } } } } } as const;

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  const { id } = await params;
  const parsed = ActiveInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_GARAGE_ENTRY', message: 'Faol avtomobil tanlovi noto‘g‘ri.' }, { status: 422 });
  const limit = await checkRateLimit(`ratelimit:garage:${userId}`, 60, 3600);
  if (!limit.allowed) return NextResponse.json({ error: 'RATE_LIMITED', message: 'Garaj amallari limiti oshdi.' }, { status: 429 });
  try {
    const item = await prisma.$transaction(async tx => {
      const current = await tx.garageEntry.findFirst({ where: { id, userId } });
      if (!current) return null;
      if (parsed.data.isActive) await tx.garageEntry.updateMany({ where: { userId }, data: { isActive: false } });
      return tx.garageEntry.update({ where: { id }, data: { isActive: parsed.data.isActive }, include: garageInclude });
    });
    if (!item) return NextResponse.json({ error: 'GARAGE_ENTRY_NOT_FOUND', message: 'Avtomobil topilmadi.' }, { status: 404 });
    return NextResponse.json({ item: { id: item.id, modelId: item.carModelId, modelName: item.carModel.name, brandId: item.carModel.brand.id, brandName: item.carModel.brand.name, year: item.year, isActive: item.isActive } });
  } catch {
    return NextResponse.json({ error: 'GARAGE_UPDATE_FAILED', message: 'Faol avtomobil yangilanmadi.' }, { status: 503 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: 'UNAUTHORIZED', message: 'Kirish talab qilinadi.' }, { status: 401 });
  const { id } = await params;
  const limit = await checkRateLimit(`ratelimit:garage:${userId}`, 60, 3600);
  if (!limit.allowed) return NextResponse.json({ error: 'RATE_LIMITED', message: 'Garaj amallari limiti oshdi.' }, { status: 429 });
  try {
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.garageEntry.findFirst({ where: { id, userId }, select: { id: true, isActive: true } });
      if (!existing) return false;
      await tx.garageEntry.delete({ where: { id } });
      if (existing.isActive) {
        const next = await tx.garageEntry.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
        if (next) await tx.garageEntry.update({ where: { id: next.id }, data: { isActive: true } });
      }
      return true;
    });
    return result ? NextResponse.json({ success: true }) : NextResponse.json({ error: 'GARAGE_ENTRY_NOT_FOUND', message: 'Avtomobil topilmadi.' }, { status: 404 });
  } catch {
    return NextResponse.json({ error: 'GARAGE_DELETE_FAILED', message: 'Avtomobil o‘chirilmadi.' }, { status: 503 });
  }
}
