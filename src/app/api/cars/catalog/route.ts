import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const brands = await prisma.carBrand.findMany({
      include: {
        models: {
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(brands);
  } catch (error) {
    console.error('Car catalog fetch error:', error);
    return NextResponse.json({ error: 'Katalog yuklanmadi' }, { status: 500 });
  }
}

