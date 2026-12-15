import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getOrSetShortMemoryCache } from '@/lib/load-guard';

export const dynamic = 'force-dynamic';

const QuerySchema = z.object({
  q: z.string().trim().max(80).default(''),
  id: z.string().trim().max(64).optional(),
  brandId: z.string().trim().max(64).optional(),
  brandSlug: z.string().trim().max(80).optional(),
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
  brands: z.enum(['1', 'true']).optional(),
});

const modelSelect = {
  id: true,
  brandId: true,
  name: true,
  slug: true,
  years: true,
  vinPrefixes: true,
  brand: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.CarModelSelect;

export async function GET(req: NextRequest) {
  const parsed = QuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Qidiruv parametrlari noto‘g‘ri.' }, { status: 400 });

  const { q, id, brandId, brandSlug, brands, offset } = parsed.data;
  const cacheKey = `cars:${req.nextUrl.searchParams.toString()}`;
  try {
    if (brands) {
      const items = await getOrSetShortMemoryCache('cars:brands', 300_000, () =>
        prisma.carBrand.findMany({
          select: { id: true, name: true, slug: true },
          orderBy: { name: 'asc' },
        })
      );
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } });
    }

    if (id) {
      const item = await getOrSetShortMemoryCache(`cars:id:${id}`, 60_000, () =>
        prisma.carModel.findUnique({ where: { id }, select: modelSelect })
      );
      return item
        ? NextResponse.json({ item }, { headers: { 'Cache-Control': 'private, max-age=60' } })
        : NextResponse.json({ item: null }, { status: 404 });
    }

    if (!q && !brandId && !brandSlug) return NextResponse.json({ items: [] });

    // A short code such as X, L9 or 7X is an exact match outside a brand.
    const terms = q.split(/\s+/).filter(Boolean);
    const exact = !brandId && !brandSlug && !terms.some(term => term.length >= 3);
    const where: Prisma.CarModelWhereInput = {
      ...(brandId ? { brandId } : {}),
      ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
      ...(exact ? { name: { equals: terms.at(-1), mode: 'insensitive' } } : {}),
      AND: terms.map(term => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { brand: { name: { contains: term, mode: 'insensitive' } } },
        ],
      })),
    };
    const size = 30;
    const matches = await getOrSetShortMemoryCache(cacheKey, 15_000, () =>
      prisma.carModel.findMany({
        where, select: modelSelect, skip: offset, take: size + 1,
        orderBy: [{ name: 'asc' }, { brand: { name: 'asc' } }, { id: 'asc' }],
      })
    );
    return NextResponse.json({ items: matches.slice(0, size), hasMore: matches.length > size },
      { headers: { 'Cache-Control': 'private, max-age=60' } });
  } catch (error) {
    console.error('[Car model search]', error);
    return NextResponse.json({ error: 'Avtomobil katalogi qidiruvida xatolik.' }, { status: 500 });
  }
}
