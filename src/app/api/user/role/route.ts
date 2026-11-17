import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const UpdateUserRoleSchema = z.object({
  role: z.enum(['BUYER', 'SELLER', 'ADMIN']),
  name: z.string().min(2, "Do‘kon yoki sotuvchi nomi kamida 2 harfdan iborat bo‘lishi kerak").optional(),
  phone: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  specializationBrands: z.array(z.string()).optional(),
  contractNumber: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = UpdateUserRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Ma’lumotlar noto‘g‘ri kiritildi', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { role, phone, region, specializationBrands } = parsed.data;

    if (role === 'SELLER') {
      // Validate phone number format (+998...)
      if (!phone || !/^\+998\d{9}$/.test(phone.replace(/\s+/g, ''))) {
        return NextResponse.json(
          { error: 'Yaroqli O‘zbekiston telefon raqamini kiriting (+998XXXXXXXXX)' },
          { status: 400 }
        );
      }

      // Validate region
      if (!region || typeof region !== 'string' || region.trim().length === 0) {
        return NextResponse.json(
          { error: 'Iltimos, viloyat/shaharni tanlang' },
          { status: 400 }
        );
      }

      // Validate specialization brands
      if (!Array.isArray(specializationBrands) || specializationBrands.length === 0) {
        return NextResponse.json(
          { error: 'Kamida bitta avtomobil brendini tanlang (masalan, Chevrolet, Daewoo)' },
          { status: 400 }
        );
      }

      const generatedContract = parsed.data.contractNumber || `OFERTA-${new Date().getFullYear()}/${Math.floor(1000 + Math.random() * 9000)}`;

      const updatedUser = await prisma.user.update({
        where: { id: session.user.id },
        data: {
          role: 'SELLER',
          name: parsed.data.name || session.user.name,
          phone: phone.replace(/\s+/g, ''),
          region: region.trim(),
          specializationBrands,
          contractNumber: generatedContract,
        },
      });

      return NextResponse.json({
        success: true,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          role: updatedUser.role,
          phone: updatedUser.phone,
          region: updatedUser.region,
          specializationBrands: updatedUser.specializationBrands,
          walletBalance: Number(updatedUser.walletBalance),
        },
      });
    } else if (role === 'BUYER') {
      const updatedUser = await prisma.user.update({
        where: { id: session.user.id },
        data: { role: 'BUYER' },
      });

      return NextResponse.json({
        success: true,
        user: {
          id: updatedUser.id,
          role: updatedUser.role,
        },
      });
    }

    return NextResponse.json({ error: 'Noto‘g‘ri rol' }, { status: 400 });
  } catch (error) {
    console.error('Role update error:', error);
    return NextResponse.json({ error: 'Server xatosi yuz berdi' }, { status: 500 });
  }
}

