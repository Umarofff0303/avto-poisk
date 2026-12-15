import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseCoordinatesFromInput } from '@/lib/geo-map';

const ReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  contractNumber: z.string().optional(),
  rejectionReason: z.string().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Ruxsat etilmagan' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => null);
    const parsed = ReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Noto‘g‘ri ma’lumot' }, { status: 400 });
    }

    const { action, contractNumber, rejectionReason } = parsed.data;

    const application = await prisma.sellerApplication.findUnique({
      where: { id },
    });

    if (!application) {
      return NextResponse.json({ error: 'Ariza topilmadi' }, { status: 404 });
    }

    if (application.status !== 'PENDING') {
      return NextResponse.json({ error: 'Bu ariza allaqachon ko‘rib chiqilgan' }, { status: 400 });
    }

    if (action === 'APPROVE') {
      const finalContract =
        contractNumber?.trim() ||
        `SH-${new Date().getFullYear()}/${id.slice(-8).toUpperCase()}`;

      // Resolve coordinates if not provided directly
      const parsedCoords =
        application.latitude && application.longitude
          ? { lat: Number(application.latitude), lng: Number(application.longitude) }
          : parseCoordinatesFromInput(application.locationUrl, application.address);

      await prisma.$transaction([
        // 1. Mark application as APPROVED
        prisma.sellerApplication.update({
          where: { id, status: 'PENDING' },
          data: {
            status: 'APPROVED',
            reviewedAt: new Date(),
            reviewedBy: session.user.id,
            latitude: parsedCoords?.lat ?? undefined,
            longitude: parsedCoords?.lng ?? undefined,
          },
        }),
        // 2. Upgrade user to SELLER with official contract number, verified status, and map location
        prisma.user.update({
          where: { id: application.userId, role: 'BUYER' },
          data: {
            role: 'SELLER',
            name: application.storeName,
            storeName: application.storeName,
            phone: application.phone,
            region: application.region,
            marketAddress: application.address,
            marketName: application.marketName || (parsedCoords && 'marketName' in parsedCoords ? parsedCoords.marketName : null) || null,
            marketRow: application.marketRow || null,
            shopNumber: application.shopNumber || null,
            locationUrl: application.locationUrl || null,
            latitude: parsedCoords?.lat ?? undefined,
            longitude: parsedCoords?.lng ?? undefined,
            addressNote: application.addressNote || null,
            isVerified: true,
            specializationBrands: application.specializationBrands,
            contractNumber: finalContract,
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        message: `Sotuvchi roli berildi. Shartnoma raqami ${finalContract}`,
      });
    } else {
      // REJECT
      await prisma.sellerApplication.update({
        where: { id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          rejectionReason: rejectionReason?.trim() || 'Moderator talablariga mos kelmadi',
          reviewedAt: new Date(),
          reviewedBy: session.user.id,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Ariza rad etildi',
      });
    }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2025') {
      return NextResponse.json({ error: 'Ariza yoki hisob holati o‘zgargan. Ro‘yxatni yangilang.' }, { status: 409 });
    }
    console.error('[AdminApplicationReview Error]:', error);
    return NextResponse.json({ error: 'Arizani ko‘rib chiqishda xatolik' }, { status: 500 });
  }
}
