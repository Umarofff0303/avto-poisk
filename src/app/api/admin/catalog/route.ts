import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const AddCarModelSchema = z.object({
  brandId: z.string().min(1, 'Brend tanlanishi shart'),
  name: z.string().min(1, 'Model nomi kiritilishi shart').max(100),
  vinPrefixes: z.array(z.string()).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || (session.user as { role?: string }).role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
  }
  const brands = await prisma.carBrand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
  return NextResponse.json({ brands });
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const parsed = AddCarModelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Brend va model nomi majburiy', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { brandId, name, vinPrefixes } = parsed.data;

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const model = await prisma.carModel.create({
      data: {
        brandId,
        name,
        slug,
        vinPrefixes: Array.isArray(vinPrefixes) ? vinPrefixes : [],
      },
    });

    return NextResponse.json({ success: true, model });
  } catch (error) {
    console.error('Add car model error:', error);
    return NextResponse.json({ error: 'Model qo‘shishda xatolik' }, { status: 500 });
  }
}

