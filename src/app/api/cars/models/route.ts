import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { invalidateCache } from '@/lib/cache';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

const CreateModelSchema = z.object({
  brandId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N}][\p{L}\p{N}\s./()+_-]*$/u, 'Model nomi harf yoki raqamdan boshlansin.'),
});

function makeSlug(value: string) {
  const slug = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || `model-${Date.now().toString(36)}`;
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Avval tizimga kiring.' }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
    if (!user || !['SELLER', 'ADMIN'].includes(user.role)) {
      return NextResponse.json({ error: 'Model qo‘shish uchun tasdiqlangan sotuvchi bo‘lish kerak.' }, { status: 403 });
    }

    const rate = await checkRateLimit(`ratelimit:vehicle-model-create:${session.user.id}`, 20, 86400);
    if (!rate.allowed) return NextResponse.json({ error: 'Bir kunda yangi model qo‘shish limiti tugadi.' }, { status: 429 });

    const body = CreateModelSchema.safeParse(await req.json());
    if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message || 'Model ma’lumotlari noto‘g‘ri.' }, { status: 400 });
    const name = body.data.name.replace(/\s+/g, ' ');

    const brand = await prisma.carBrand.findUnique({ where: { id: body.data.brandId }, select: { id: true, name: true, slug: true } });
    if (!brand) return NextResponse.json({ error: 'Brend topilmadi. Avval katalogdagi brendni tanlang.' }, { status: 404 });

    const existing = await prisma.carModel.findFirst({
      where: { brandId: brand.id, name: { equals: name, mode: 'insensitive' } },
      select: { id: true, brandId: true, name: true, slug: true, years: true, vinPrefixes: true },
    });
    if (existing) {
      return NextResponse.json({ item: { ...existing, brand }, created: false });
    }

    try {
      const item = await prisma.carModel.create({
        data: { brandId: brand.id, name, slug: makeSlug(name), years: [], vinPrefixes: [] },
        select: { id: true, brandId: true, name: true, slug: true, years: true, vinPrefixes: true },
      });
      await Promise.all([
        invalidateCache('cache:cars:catalog:all'),
        invalidateCache('cache:cars:catalog:limited:v2'),
      ]);
      return NextResponse.json({ item: { ...item, brand }, created: true }, { status: 201 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const raced = await prisma.carModel.findFirst({
          where: { brandId: brand.id, name: { equals: name, mode: 'insensitive' } },
          select: { id: true, brandId: true, name: true, slug: true, years: true, vinPrefixes: true },
        });
        if (raced) return NextResponse.json({ item: { ...raced, brand }, created: false });
      }
      throw error;
    }
  } catch (error) {
    console.error('[Create vehicle model]', error);
    return NextResponse.json({ error: 'Modelni avtomobil katalogiga qo‘shib bo‘lmadi.' }, { status: 500 });
  }
}
