import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrSetCache } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Legacy compatibility only. New pickers use /api/cars/search and never download
    // the entire model table into the browser.
    const brands = await getOrSetCache('cache:cars:catalog:limited:v2', 600, async () => {
      return prisma.carBrand.findMany({
        include: {
          models: {
            orderBy: { name: 'asc' },
            take: 100,
          },
        },
        orderBy: { name: 'asc' },
      });
    });

    return NextResponse.json(brands, {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
      },
    });
  } catch (error) {
    console.error('Car catalog fetch error:', error);
    return NextResponse.json({ error: 'Katalog yuklanmadi' }, { status: 500 });
  }
}
