import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const QuerySchema = z.object({
  q: z.string().trim().max(80).default(''),
  id: z.string().trim().max(64).optional(),
  brandId: z.string().trim().max(64).optional(),
  brandSlug: z.string().trim().max(80).optional(),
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

  const { q, id, brandId, brandSlug, brands } = parsed.data;
  try {
    if (brands) {
      const items = await prisma.carBrand.findMany({
        select: { id: true, name: true, slug: true },
        orderBy: { name: 'asc' },
      });
      return NextResponse.json({ items }, { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } });
    }

    if (id) {
      const item = await prisma.carModel.findUnique({ where: { id }, select: modelSelect });
      return item
        ? NextResponse.json({ item }, { headers: { 'Cache-Control': 'private, max-age=60' } })
        : NextResponse.json({ item: null }, { status: 404 });
    }

    // Keep broad queries out of PostgreSQL. From 3 characters onward, pg_trgm
    // indexes make substring lookup practical for catalogs with millions of rows.
    if (q.length < 3) return NextResponse.json({ items: [], minQueryLength: 3 });

    const terms = q.split(/\s+/).filter(Boolean);
    const indexedTerms = terms.filter((term) => term.length >= 3);
    const shortTerms = terms.filter((term) => term.length < 3);
    if (indexedTerms.length === 0) return NextResponse.json({ items: [], minQueryLength: 3 });
    const where: Prisma.CarModelWhereInput = {
      ...(brandId ? { brandId } : {}),
      ...(brandSlug ? { brand: { slug: brandSlug } } : {}),
      AND: indexedTerms.map((term) => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { brand: { name: { contains: term, mode: 'insensitive' } } },
        ],
      })),
    };

    const candidates = await prisma.carModel.findMany({
      where,
      select: modelSelect,
      orderBy: [{ name: 'asc' }, { brand: { name: 'asc' } }],
      // Fetch a modest candidate window when initials like X3 or EV need an
      // additional in-memory filter; the indexed 3+ character term narrows it first.
      take: shortTerms.length > 0 ? 100 : 20,
    });
    const items = candidates
      .filter((item) => shortTerms.every((term) => `${item.brand.name} ${item.name}`.toLocaleLowerCase().includes(term.toLocaleLowerCase())))
      .slice(0, 20);
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, max-age=0, must-revalidate' } });
  } catch (error) {
    console.error('[Car model search]', error);
    return NextResponse.json({ error: 'Avtomobil katalogi qidiruvida xatolik.' }, { status: 500 });
  }
}
