import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { hashAdminPassword } from '@/lib/admin-password';
import { getClientIp } from '@/lib/request-ip';
import { verifyTurnstileToken } from '@/lib/cloudflare-turnstile';
import { phonesMatch } from '@/lib/phone';
import { verifyAndConsumeEmailOtp } from '@/lib/mailer';

const ResetSchema = z.object({
  email: z.string().trim().email('To‘g‘ri email manzilini kiriting'),
  phone: z.string().trim().min(7, 'Telefon raqamingizni kiriting').max(30),
  otp: z.string().trim().regex(/^\d{6}$/, '6 xonali tasdiqlash kodini to‘liq kiriting'),
  newPassword: z
    .string()
    .min(8, 'Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak')
    .max(256, 'Parol juda uzun'),
  turnstileToken: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);
    const ipLimit = await checkRateLimit(`ratelimit:reset-pw:ip:${clientIp}`, 12, 900);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'Urinishlar soni oshib ketdi. Birozdan keyin qayta urinib ko‘ring.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = ResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Kiritilgan ma’lumotlar noto‘g‘ri' },
        { status: 400 }
      );
    }

    const { email, phone, otp, newPassword, turnstileToken } = parsed.data;
    const cleanEmail = email.toLowerCase().trim();

    const turnstile = await verifyTurnstileToken({ token: turnstileToken, remoteIp: clientIp });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, role: true, phone: true },
    });

    if (!user || user.role === 'ADMIN' || !user.phone || !phonesMatch(user.phone, phone)) {
      return NextResponse.json(
        { error: 'Email yoki telefon raqami mos kelmadi.' },
        { status: 400 }
      );
    }

    const otpCheck = await verifyAndConsumeEmailOtp({ email: cleanEmail, otp });
    if (!otpCheck.ok) {
      return NextResponse.json({ error: otpCheck.error }, { status: otpCheck.status });
    }

    const passwordHash = await hashAdminPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerified: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Parolingiz muvaffaqiyatli yangilandi! Endi yangi parol bilan tizimga kiring.',
    });
  } catch (error) {
    console.error('[ResetPassword Error]:', error);
    return NextResponse.json({ error: 'Parolni tiklashda server xatosi yuz berdi' }, { status: 500 });
  }
}
