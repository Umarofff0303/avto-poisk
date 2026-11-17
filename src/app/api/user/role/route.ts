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

    const { role } = parsed.data;

    // SECURITY: Prevent Broken Access Control (OWASP Top 10)
    // Users CANNOT self-promote to SELLER or ADMIN via this endpoint.
    // Becoming a SELLER strictly requires submitting a SellerApplication (/api/seller/application)
    // and receiving manual verification and approval by an ADMIN.
    if (role === 'SELLER' || role === 'ADMIN') {
      return NextResponse.json(
        {
          error:
            'Sotuvchi bo‘lish uchun do‘kon arizasini topshirishingiz lozim. Iltimos, do‘konni ro‘yxatdan o‘tkazish arizasini to‘ldiring.',
          redirectTo: '/seller/register',
          requiresApplication: true,
        },
        { status: 403 }
      );
    }

    if (role === 'BUYER') {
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

