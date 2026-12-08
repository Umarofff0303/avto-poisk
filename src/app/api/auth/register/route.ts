import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { hashAdminPassword } from '@/lib/admin-password';
import { getClientIp } from '@/lib/request-ip';
import { verifyTurnstileToken } from '@/lib/cloudflare-turnstile';
import { normalizePhone } from '@/lib/phone';

const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Ism kamida 2 ta harfdan iborat bo‘lishi kerak').max(80),
  email: z.string().trim().email('To‘g‘ri email manzilini kiriting'),
  phone: z.string().trim().min(7, 'Telefon raqamingizni to‘liq kiriting').max(30),
  password: z
    .string()
    .min(8, 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak')
    .max(256, 'Parol juda uzun'),
  turnstileToken: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);
    const ipLimit = await checkRateLimit(`ratelimit:register:ip:${clientIp}`, 15, 900);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'Urinishlar soni oshib ketdi. Birozdan keyin qayta urinib ko‘ring.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Ro‘yxatdan o‘tish ma’lumotlari noto‘g‘ri' },
        { status: 400 }
      );
    }

    const { name, email, phone, password, turnstileToken } = parsed.data;
    const cleanEmail = email.toLowerCase().trim();
    const normalizedPhone = normalizePhone(phone);

    if (!normalizedPhone) {
      return NextResponse.json(
        { error: 'Yaroqli telefon raqamini kiriting (masalan: +998901234567)' },
        { status: 400 }
      );
    }

    const turnstile = await verifyTurnstileToken({ token: turnstileToken, remoteIp: clientIp });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, role: true, passwordHash: true, name: true, phone: true },
    });

    if (existing?.role === 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Bu email administrator hisobiga tegishli. Admin panelga /admin-login orqali kiring.',
          redirectTo: '/admin-login',
        },
        { status: 403 }
      );
    }

    if (existing?.passwordHash) {
      return NextResponse.json(
        {
          error: 'Bu email bilan allaqachon akkaunt ochilgan. «Kirish» bo‘limidan kiring.',
          alreadyRegistered: true,
        },
        { status: 409 }
      );
    }

    const phoneOwner = await prisma.user.findFirst({
      where: { phone: normalizedPhone },
      select: { id: true },
    });
    if (phoneOwner && phoneOwner.id !== existing?.id) {
      return NextResponse.json(
        {
          error: 'Bu telefon raqami boshqa hisobga biriktirilgan. Boshqa raqam kiriting yoki «Kirish» bo‘limidan foydalaning.',
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashAdminPassword(password);

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            name: existing.name || name.trim(),
            phone: existing.phone || normalizedPhone,
            passwordHash,
            emailVerified: new Date(),
          },
          select: { id: true, email: true, name: true, role: true },
        })
      : await prisma.user.create({
          data: {
            email: cleanEmail,
            name: name.trim(),
            phone: normalizedPhone,
            role: 'BUYER',
            passwordHash,
            emailVerified: new Date(),
          },
          select: { id: true, email: true, name: true, role: true },
        });

    return NextResponse.json(
      {
        success: true,
        email: user.email,
        message: 'Akkauntingiz yaratildi! Endi email va parolingiz bilan tizimga kiring.',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Auth Register Error]:', error);
    return NextResponse.json(
      { error: 'Ro‘yxatdan o‘tishda server xatoligi yuz berdi' },
      { status: 500 }
    );
  }
}
