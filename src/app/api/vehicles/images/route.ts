import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

const ImageQuery = z.object({
  modelId: z.string().min(1).max(100),
  year: z.coerce.number().int().min(1950).max(2100).optional(),
  bodyStyle: z.string().trim().max(40).optional(),
});

export async function GET(req: NextRequest) {
  const parsed = ImageQuery.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ image: null }, { status: 400 });
  try {
    const images = await prisma.vehicleImage.findMany({
      where: {
        carModelId: parsed.data.modelId,
        isVerified: true,
        ...(parsed.data.year ? { AND: [
          { OR: [{ yearFrom: null }, { yearFrom: { lte: parsed.data.year } }] },
          { OR: [{ yearTo: null }, { yearTo: { gte: parsed.data.year } }] },
        ] } : {}),
        ...(parsed.data.bodyStyle ? { bodyStyle: parsed.data.bodyStyle } : {}),
      },
      select: { imageUrl: true, yearFrom: true, yearTo: true, bodyStyle: true, usageBasis: true },
      orderBy: { verifiedAt: 'desc' }, take: 1,
    });
    return NextResponse.json({ image: images[0] || null }, { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } });
  } catch {
    return NextResponse.json({ image: null }, { status: 503 });
  }
}
