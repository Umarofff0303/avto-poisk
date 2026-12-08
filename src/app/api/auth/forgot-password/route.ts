import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { getClientIp } from '@/lib/request-ip';
import { verifyTurnstileToken } from '@/lib/cloudflare-turnstile';
import { normalizePhone, phonesMatch } from '@/lib/phone';
import { createAndSendOtpEmail, isMailerConfigured } from '@/lib/mailer';

const ForgotSchema = z.object({
  email: z.string().trim().email('To‘g‘ri email manzilini kiriting'),
  phone: z.string().trim().min(7, 'Telefon raqamingizni kiriting').max(30),
  turnstileToken: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);
    const ipLimit = await checkRateLimit(`ratelimit:forgot:ip:${clientIp}`, 10, 900);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'Urinishlar soni oshib ketdi. Birozdan keyin qayta urinib ko‘ring.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = ForgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Email va telefon raqamini tekshiring' },
        { status: 400 }
      );
    }

    const { email, phone, turnstileToken } = parsed.data;
    const cleanEmail = email.toLowerCase().trim();

    const turnstile = await verifyTurnstileToken({ token: turnstileToken, remoteIp: clientIp });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    if (!normalizePhone(phone)) {
      return NextResponse.json(
        { error: 'Yaroqli telefon raqamini kiriting (masalan: +998901234567)' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true, name: true, phone: true, role: true },
    });

    if (user?.role === 'ADMIN') {
      return NextResponse.json(
        {
          error: 'Administrator hisobi uchun parolni tiklash /admin-login va server sozlamalari orqali amalga oshiriladi.',
          redirectTo: '/admin-login',
        },
        { status: 403 }
      );
    }

    if (!user || !user.phone || !phonesMatch(user.phone, phone)) {
      return NextResponse.json(
        {
          error: 'Email yoki hisobga biriktirilgan telefon raqami mos kelmadi. Ma’lumotlarni tekshirib qayta urinib ko‘ring.',
        },
        { status: 400 }
      );
    }

    if (!isMailerConfigured()) {
      return NextResponse.json(
        { error: 'Email xizmati vaqtincha ishlamayapti. Administratorga xabar bering.' },
        { status: 503 }
      );
    }

    const emailLimit = await checkRateLimit(`ratelimit:forgot:email:${cleanEmail}`, 5, 900);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: 'Kod so‘rash limiti tugadi. 15 daqiqadan so‘ng qayta urinib ko‘ring.' },
        { status: 429 }
      );
    }

    const cooldownCheck = await checkRateLimit(`ratelimit:otp:cooldown:${cleanEmail}`, 1, 60);
    if (!cooldownCheck.allowed) {
      return NextResponse.json(
        { error: 'Iltimos, yangi kod so‘rashdan oldin 60 soniya kuting.' },
        { status: 429 }
      );
    }

    try {
      await createAndSendOtpEmail({
        email: cleanEmail,
        purpose: 'recovery',
        name: user.name,
      });
    } catch (mailErr) {
      console.error('[ForgotPassword Mail Error]:', mailErr);
      return NextResponse.json(
        { error: 'Emailga tiklash kodini yuborishda xatolik yuz berdi.' },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Login va telefon raqamingiz tasdiqlandi! AVTOPOISK nomidan emailingizga 6 xonali kod yuborildi.',
    });
  } catch (error) {
    console.error('[ForgotPassword Error]:', error);
    return NextResponse.json({ error: 'Server xatoligi yuz berdi' }, { status: 500 });
  }
}
