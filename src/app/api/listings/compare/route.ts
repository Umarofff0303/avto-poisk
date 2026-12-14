import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { listingInclude, serializeListing } from '@/lib/listing-data';

const CompareInput = z.object({
  ids: z.array(z.string().min(1).max(100)).min(2).max(4),
  configId: z.string().max(100).optional(),
  year: z.number().int().min(1950).max(2100).optional(),
}).refine(value => new Set(value.ids).size === value.ids.length, { message: 'E’lonlar takrorlanmasin.' });

export async function POST(req: NextRequest) {
  const parsed = CompareInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_COMPARE', message: parsed.error.issues[0]?.message || 'Solishtirish ma’lumoti noto‘g‘ri.' }, { status: 422 });

  try {
    const records = await prisma.listing.findMany({
      where: { id: { in: parsed.data.ids }, status: 'ACTIVE' },
      include: listingInclude,
    });
    if (records.length !== parsed.data.ids.length) {
      return NextResponse.json({ error: 'LISTING_CHANGED', message: 'Ayrim e’lonlar faol emas. Ularni solishtirishdan olib tashlang.' }, { status: 409 });
    }
    const ordered = parsed.data.ids.map(id => records.find(item => item.id === id)).filter((item): item is (typeof records)[number] => Boolean(item));
    const categories = new Set(ordered.map(item => item.category?.trim().toLocaleLowerCase() || ''));
    if (categories.size !== 1) return NextResponse.json({ error: 'CATEGORY_MISMATCH', message: 'Faqat bir xil toifadagi e’lonlarni solishtirish mumkin.' }, { status: 422 });

    const configId = parsed.data.configId;
    const year = parsed.data.year;
    return NextResponse.json({ items: ordered.map(item => {
      const fitment = configId ? item.compatibleModels.find(row => row.carModelId === configId) : undefined;
      let fitmentStatus = 'not_selected';
      if (configId) {
        fitmentStatus = !fitment || fitment.status === 'INCOMPATIBLE' ? 'incompatible'
          : fitment.status === 'CONFIRMED' && (!year || ((!fitment.yearFrom || year >= fitment.yearFrom) && (!fitment.yearTo || year <= fitment.yearTo))) ? 'confirmed'
          : fitment.status === 'CONFIRMED' ? 'incompatible' : 'unknown';
      }
      return { ...serializeListing(item, undefined, configId), fitmentStatus };
    }) });
  } catch {
    return NextResponse.json({ error: 'COMPARE_UNAVAILABLE', message: 'Solishtirishni yuklab bo‘lmadi. Qayta urinib ko‘ring.' }, { status: 503 });
  }
}
