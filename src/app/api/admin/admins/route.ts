import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hashAdminPassword } from '@/lib/admin-password';

/** List all administrators */
export async function GET() {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat etilmagan.' }, { status: 403 });
  }

  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({ admins });
}

const accountSchema = z.object({
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().email().max(254).toLowerCase(),
  role: z.enum(['ADMIN', 'SELLER']).default('ADMIN'),
  password: z.string().min(8).max(256).refine(value => value.trim().length >= 8),
  phone: z.string().trim().max(30).optional(),
  contractNumber: z.string().trim().max(80).optional(),
});
const editSchema = accountSchema.partial().extend({
  id: z.string().min(1), role: z.enum(['ADMIN', 'SELLER']), name: z.string().trim().min(1).max(100),
});
const failure = (error: string, status: number) => NextResponse.json({ error }, { status });
const duplicate = 'Bu emailda hisob mavjud. Mavjud hisobni tahrirlang.';
const reservedEmail = () => process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
function accountError(error: unknown) {
  if (error && typeof error === 'object' && 'code' in error) {
    if (error.code === 'P2002') return failure(duplicate, 409);
    if (error.code === 'P2025') return failure('Hisob yoki rol o‘zgargan.', 409);
  }
  return failure('Hisobni saqlab bo‘lmadi.', 500);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') return failure('Ruxsat etilmagan.', 403);
  const input = accountSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return failure('Email va parolni tekshiring. Parol kamida 8 belgi bo‘lsin.', 400);
  const { email, role, password, phone, contractNumber } = input.data;
  const name = input.data.name || email.split('@')[0];
  if (email === reservedEmail()) return failure(duplicate, 409);
  if (role === 'SELLER' && (!phone || phone.length < 7 || !contractNumber)) {
    return failure('Telefon va shartnoma raqamini kiriting.', 400);
  }
  try {
    const account = await prisma.user.create({
      data: { email, role, name, passwordHash: await hashAdminPassword(password), emailVerified: new Date(),
        ...(role === 'SELLER' ? { phone, contractNumber, storeName: name, isVerified: true } : {}) },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    return NextResponse.json({ success: true, ...(role === 'ADMIN' ? { admin: account } : { seller: account }) });
  } catch (error) { return accountError(error); }
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') return failure('Ruxsat etilmagan.', 403);
  const input = editSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return failure('Ism, email va yangi parolni tekshiring.', 400);
  const { id, role, name, email, password, phone, contractNumber } = input.data;
  try {
    const current = await prisma.user.findUnique({ where: { id, role }, select: { email: true, role: true } });
    if (!current || current.role !== role) return failure('Hisob yoki rol o‘zgargan.', 409);
    if (email && current.email && current.email !== email) return failure('Mavjud loginni almashtirib bo‘lmaydi.', 400);
    if (!current.email && email === reservedEmail() && email) return failure(duplicate, 409);
    if (password && !current.email && !email) return failure('Parol uchun email kiriting.', 400);
    await prisma.user.update({
      where: { id, role, AND: { email: current.email } },
      data: { name, ...(role === 'SELLER' ? { phone, contractNumber } : {}),
        ...(!current.email && email ? { email } : {}),
        ...(password ? { passwordHash: await hashAdminPassword(password) } : {}) },
      select: { id: true },
    });
    return NextResponse.json({ success: true });
  } catch (error) { return accountError(error); }
}

/** Remove administrator (demote to BUYER) */
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (session?.user?.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Ruxsat etilmagan.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Admin ID ko‘rsatilmadi.' }, { status: 400 });
    }

    if (id === session.user.id) {
      return NextResponse.json({ error: 'O‘zingizni adminlikdan chiqara olmaysiz.' }, { status: 400 });
    }

    await prisma.user.update({
      where: { id, role: 'ADMIN' },
      data: {
        role: 'BUYER',
        passwordHash: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Admin muvaffaqiyatli o‘chirildi (foydalanuvchi xaridor roliga o‘tkazildi).',
    });
  } catch (error: unknown) {
    console.error('Delete admin error:', error);
    return NextResponse.json({ error: 'Adminni o‘chirishda xatolik yuz berdi.' }, { status: 500 });
  }
}
