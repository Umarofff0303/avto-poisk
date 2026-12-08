import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const CreateApplicationSchema = z.object({
  storeName: z.string().min(2, "Do‘kon yoki savdo nuqtasi nomini kiriting"),
  phone: z.string().min(7, "Telefon raqamini to‘g‘ri kiriting"),
  innOrTaxId: z.string().optional().nullable(),
  address: z.string().min(3, "Do‘kon yoki bozor manzilini aniq kiriting"),
  region: z.string().min(2, "Viloyat yoki shaharni tanlang"),
  specializationBrands: z.array(z.string()).min(1, "Kamida bitta avtomobil brendini tanlang"),
  notes: z.string().optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  locationUrl: z.string().max(1000).optional().nullable(),
  addressNote: z.string().optional().nullable(),
});

// GET /api/seller/application - get user's latest application status
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const application = await prisma.sellerApplication.findFirst({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ application });
  } catch (error: any) {
    console.error('[SellerApplication GET Error]:', error);
    return NextResponse.json({ error: 'Arizani yuklashda xatolik' }, { status: 500 });
  }
}

// POST /api/seller/application - submit a store application (Lead)
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = CreateApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Ma’lumotlar noto‘g‘ri kiritildi' },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Check if user already has an active PENDING application
    const existingPending = await prisma.sellerApplication.findFirst({
      where: {
        userId: session.user.id,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      return NextResponse.json(
        { error: 'Sizning arizangiz allaqachon yuborilgan va moderator tomonidan ko‘rib chiqilmoqda' },
        { status: 400 }
      );
    }

    // Create new application
    const application = await prisma.sellerApplication.create({
      data: {
        userId: session.user.id,
        storeName: data.storeName.trim(),
        phone: data.phone.trim(),
        innOrTaxId: data.innOrTaxId?.trim() || null,
        address: data.address.trim(),
        region: data.region.trim(),
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        locationUrl: data.locationUrl?.trim() || null,
        addressNote: data.addressNote?.trim() || null,
        specializationBrands: data.specializationBrands,
        notes: data.notes?.trim() || null,
        status: 'PENDING',
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Arizangiz muvaffaqiyatli qabul qilindi. Moderatorlarimiz tez orada siz bilan bog‘lanadi.',
        application,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[SellerApplication POST Error]:', error);
    return NextResponse.json({ error: 'Ariza yuborishda xatolik yuz berdi' }, { status: 500 });
  }
}
