import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { vehiclePhoto } from '@/lib/vehicle-photo';
import { prisma } from '@/lib/prisma';
import { getOrSetShortMemoryCache } from '@/lib/load-guard';

const ImageQuery = z.object({
  modelId: z.string().min(1).max(100),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  bodyStyle: z.string().trim().max(40).optional(),
});

export async function GET(req: NextRequest) {
  const parsed = ImageQuery.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ image: null }, { status: 400 });

  const { modelId, year, bodyStyle } = parsed.data;
  const cacheKey = `vehicle-img:${modelId}:${year ?? ''}:${bodyStyle ?? ''}`;

  try {
    const image = await getOrSetShortMemoryCache(cacheKey, 60_000, async () => {
      const images = await prisma.vehicleImage.findMany({
        where: {
          carModelId: modelId,
          isVerified: true,
          ...(year
            ? {
                AND: [
                  { OR: [{ yearFrom: null }, { yearFrom: { lte: year } }] },
                  { OR: [{ yearTo: null }, { yearTo: { gte: year } }] },
                ],
              }
            : {}),
          ...(bodyStyle ? { bodyStyle } : {}),
        },
        select: { imageUrl: true, yearFrom: true, yearTo: true, bodyStyle: true, usageBasis: true },
        orderBy: { verifiedAt: 'desc' },
        take: 1,
      });

      if (images[0] || bodyStyle) return images[0] || null;
      const model = await prisma.carModel.findUnique({
        where: { id: modelId },
        select: { name: true, brand: { select: { name: true } } },
      });
      return model ? await vehiclePhoto(model.brand.name, model.name, year) : null;
    });

    return NextResponse.json(
      { image },
      { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } }
    );
  } catch {
    return NextResponse.json({ image: null }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
