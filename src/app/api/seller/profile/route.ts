import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseCoordinatesFromInput, formatStoreLocation } from '@/lib/geo-map';

const UpdateSellerProfileSchema = z.object({
  storeName: z.string().min(2).optional(),
  phone: z.string().min(7).optional(),
  region: z.string().optional(),
  marketName: z.string().optional().nullable(),
  marketRow: z.string().optional().nullable(),
  shopNumber: z.string().optional().nullable(),
  marketAddress: z.string().optional().nullable(),
  locationUrl: z.string().optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  addressNote: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        storeName: true,
        phone: true,
        region: true,
        marketName: true,
        marketRow: true,
        shopNumber: true,
        marketAddress: true,
        locationUrl: true,
        latitude: true,
        longitude: true,
        addressNote: true,
        isVerified: true,
        contractNumber: true,
        role: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
    }

    const formattedAddress = formatStoreLocation({
      marketName: user.marketName,
      marketRow: user.marketRow,
      shopNumber: user.shopNumber,
      marketAddress: user.marketAddress,
      region: user.region,
    });

    return NextResponse.json({
      profile: {
        ...user,
        latitude: user.latitude ? Number(user.latitude) : null,
        longitude: user.longitude ? Number(user.longitude) : null,
        formattedAddress,
      },
    });
  } catch (error) {
    console.error('Fetch seller profile error:', error);
    return NextResponse.json({ error: 'Server xatosi' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const userRole = (session.user as any)?.role;
    if (userRole !== 'SELLER' && userRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Faqat sotuvchilar do‘kon ma’lumotlarini tahrirlay oladi' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = UpdateSellerProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Noto‘g‘ri ma’lumot kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    let finalLat = data.latitude;
    let finalLng = data.longitude;

    // If coordinates were not explicitly provided, attempt to auto-parse from locationUrl or marketAddress
    if ((finalLat === undefined || finalLat === null) && (data.locationUrl || data.marketAddress)) {
      const parsedCoords = parseCoordinatesFromInput(data.locationUrl, data.marketAddress);
      if (parsedCoords) {
        finalLat = parsedCoords.lat;
        finalLng = parsedCoords.lng;
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        storeName: data.storeName,
        phone: data.phone,
        region: data.region,
        marketName: data.marketName,
        marketRow: data.marketRow,
        shopNumber: data.shopNumber,
        marketAddress: data.marketAddress,
        locationUrl: data.locationUrl,
        addressNote: data.addressNote,
        latitude: finalLat !== undefined ? finalLat : undefined,
        longitude: finalLng !== undefined ? finalLng : undefined,
      },
      select: {
        id: true,
        name: true,
        storeName: true,
        phone: true,
        region: true,
        marketName: true,
        marketRow: true,
        shopNumber: true,
        marketAddress: true,
        locationUrl: true,
        latitude: true,
        longitude: true,
        addressNote: true,
        isVerified: true,
        contractNumber: true,
      },
    });

    const formattedAddress = formatStoreLocation({
      marketName: updatedUser.marketName,
      marketRow: updatedUser.marketRow,
      shopNumber: updatedUser.shopNumber,
      marketAddress: updatedUser.marketAddress,
      region: updatedUser.region,
    });

    return NextResponse.json({
      success: true,
      message: 'Do‘kon manzili va lokatsiyasi muvaffaqiyatli saqlandi!',
      profile: {
        ...updatedUser,
        latitude: updatedUser.latitude ? Number(updatedUser.latitude) : null,
        longitude: updatedUser.longitude ? Number(updatedUser.longitude) : null,
        formattedAddress,
      },
    });
  } catch (error) {
    console.error('Update seller profile error:', error);
    return NextResponse.json({ error: 'Do‘kon ma’lumotlarini saqlashda xatolik' }, { status: 500 });
  }
}
