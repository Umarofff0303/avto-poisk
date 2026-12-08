import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { getClientIp } from '@/lib/request-ip';
import { verifyTurnstileToken } from '@/lib/cloudflare-turnstile';
import { createAndSendOtpEmail, isMailerConfigured } from '@/lib/mailer';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = body?.email;
    const intent = body?.intent === 'login' || body?.intent === 'register' ? body.intent : undefined;
    const turnstileToken = typeof body?.turnstileToken === 'string' ? body.turnstileToken : null;

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Yaroqli email kiriting' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const clientIp = getClientIp(req.headers);

    const turnstile = await verifyTurnstileToken({ token: turnstileToken, remoteIp: clientIp });
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    if (intent) {
      const existingUser = await prisma.user.findUnique({
        where: { email: cleanEmail },
        select: { id: true, role: true, passwordHash: true },
      });

      if (existingUser?.role === 'ADMIN') {
        return NextResponse.json(
          {
            error: 'Bu email administrator hisobiga ulangan. Iltimos, Admin kirish sahifasi (/admin-login) orqali parol bilan kiring.',
            isAdminAccount: true,
            redirectTo: '/admin-login',
          },
          { status: 403 }
        );
      }

      if (intent === 'login' && !existingUser) {
        return NextResponse.json(
          {
            error: 'Bu email bilan hali akkaunt ochilmagan. Avval «Ro‘yxatdan o‘tish» bo‘limida akkaunt yarating.',
            requiresRegistration: true,
          },
          { status: 404 }
        );
      }

      if (intent === 'register' && existingUser?.passwordHash) {
        return NextResponse.json(
          {
            error: 'Bu email allaqachon ro‘yxatdan o‘tgan. «Kirish» bo‘limidan foydalaning.',
            alreadyRegistered: true,
          },
          { status: 409 }
        );
      }
    }

    if (!isMailerConfigured()) {
      return NextResponse.json(
        { error: 'Email xizmati vaqtincha ishlamayapti. Administratorga xabar bering.' },
        { status: 503 }
      );
    }

    const ipLimit = await checkRateLimit(`ratelimit:otp:ip:${clientIp}`, 10, 900);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'Urinishlar soni oshib ketdi. Iltimos, keyinroq qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    const emailLimit = await checkRateLimit(`ratelimit:otp:email:${cleanEmail}`, 5, 900);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: 'Ushbu email uchun so‘rovlar chegarasi oshdi. 15 daqiqadan so‘ng qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    const cooldownCheck = await checkRateLimit(`ratelimit:otp:cooldown:${cleanEmail}`, 1, 60);
    if (!cooldownCheck.allowed) {
      return NextResponse.json(
        { error: 'Iltimos, yangi kod so‘rashdan oldin 60 soniya kuting' },
        { status: 429 }
      );
    }

    const recentToken = await prisma.emailOtpToken.findFirst({
      where: {
        email: cleanEmail,
        createdAt: { gte: new Date(Date.now() - 60 * 1000) },
      },
    });
    if (recentToken) {
      return NextResponse.json(
        { error: 'Iltimos, yangi kod so‘rashdan oldin 60 soniya kuting' },
        { status: 429 }
      );
    }

    try {
      await createAndSendOtpEmail({ email: cleanEmail, purpose: 'login' });
    } catch (mailErr: unknown) {
      const err = mailErr as { code?: string; message?: string };
      console.error('[Nodemailer] OTP delivery failed:', {
        code: err?.code || 'UNKNOWN',
        message: err?.message,
      });
      return NextResponse.json(
        { error: 'Email orqali tasdiqlash kodi yuborib bo‘lmadi. SMTP sozlamalarini tekshiring.' },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'AVTOPOISK nomidan kod emailingizga yuborildi. Xat ko‘rinmasa, Spam/Junk papkasini tekshiring.',
    });
  } catch (error) {
    console.error('[SendOTP Error]:', error);
    return NextResponse.json({ error: 'Server xatoligi yuz berdi' }, { status: 500 });
  }
}
