import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat berilmagan' }, { status: 403 });
    }

    const { brandId, name, vinPrefixes } = await req.json();
    if (!brandId || !name) {
      return NextResponse.json({ error: 'Brend va model nomi majburiy' }, { status: 400 });
    }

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

