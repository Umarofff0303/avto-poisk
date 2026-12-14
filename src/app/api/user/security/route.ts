import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hashAdminPassword, verifyAdminPassword } from '@/lib/admin-password';
import { normalizePhone } from '@/lib/phone';

const UpdateSecuritySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(7).max(30).optional().nullable(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'Yangi parol kamida 8 ta belgi bo‘lishi kerak').max(256).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      passwordHash: true,
      telegramId: true,
      telegramUsername: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
  }

  return NextResponse.json({
    account: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      hasPassword: Boolean(user.passwordHash),
      telegramLinked: user.telegramId !== null,
      telegramUsername: user.telegramUsername,
    },
  });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Avtorizatsiyadan o‘ting' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateSecuritySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Noto‘g‘ri ma’lumot' },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, passwordHash: true },
  });
  if (!user) {
    return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 });
  }

  const updates: {
    name?: string;
    phone?: string | null;
    passwordHash?: string;
  } = {};

  if (parsed.data.name !== undefined) {
    updates.name = parsed.data.name;
  }

  if (parsed.data.phone !== undefined) {
    if (parsed.data.phone === null || parsed.data.phone === '') {
      updates.phone = null;
    } else {
      const normalized = normalizePhone(parsed.data.phone);
      if (!normalized) {
        return NextResponse.json(
          { error: 'To‘g‘ri telefon raqamini kiriting (masalan: +998901234567)' },
          { status: 400 }
        );
      }
      const existingOwner = await prisma.user.findFirst({
        where: { phone: normalized },
        select: { id: true },
      });
      if (existingOwner && existingOwner.id !== user.id) {
        return NextResponse.json(
          { error: 'Bu telefon raqami boshqa hisobga biriktirilgan' },
          { status: 409 }
        );
      }
      updates.phone = normalized;
    }
  }

  if (parsed.data.newPassword) {
    if (user.passwordHash) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: 'Parolni o‘zgartirish uchun avval joriy parolingizni kiriting' },
          { status: 400 }
        );
      }
      const valid = await verifyAdminPassword(parsed.data.currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: 'Joriy parol noto‘g‘ri' }, { status: 400 });
      }
    }

    updates.passwordHash = await hashAdminPassword(parsed.data.newPassword);
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: updates,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      passwordHash: true,
      telegramId: true,
      telegramUsername: true,
    },
  });

  return NextResponse.json({
    success: true,
    message: 'Hisob ma’lumotlari muvaffaqiyatli yangilandi!',
    account: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      role: updated.role,
      hasPassword: Boolean(updated.passwordHash),
      telegramLinked: updated.telegramId !== null,
      telegramUsername: updated.telegramUsername,
    },
  });
}
