import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrSetCache } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Cache car brand & model catalog in Redis for 1 hour (3600s)
    // Decreases PostgreSQL catalog load by over 90%
    const brands = await getOrSetCache('cache:cars:catalog:all', 3600, async () => {
      return prisma.carBrand.findMany({
        include: {
          models: {
            orderBy: { name: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      });
    });

    return NextResponse.json(brands, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
      },
    });
  } catch (error) {
    console.error('Car catalog fetch error:', error);
    return NextResponse.json({ error: 'Katalog yuklanmadi' }, { status: 500 });
  }
}
