import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Yaroqli email kiriting' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Determine client IP for rate limiting
    const forwardedFor = req.headers.get('x-forwarded-for');
    const clientIp = forwardedFor ? forwardedFor.split(',')[0].trim() : '127.0.0.1';

    // 1. IP rate limit: max 10 requests per 15 minutes (900 seconds)
    const ipLimit = await checkRateLimit(`ratelimit:otp:ip:${clientIp}`, 10, 900);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: 'Urinishlar soni oshib ketdi. Iltimos, keyinroq qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    // 2. Email rate limit: max 5 requests per 15 minutes (900 seconds)
    const emailLimit = await checkRateLimit(`ratelimit:otp:email:${cleanEmail}`, 5, 900);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: 'Ushbu email uchun so‘rovlar chegarasi oshdi. 15 daqiqadan so‘ng qayta urinib ko‘ring' },
        { status: 429 }
      );
    }

    // 3. Cooldown check: 60 seconds interval between requests
    const cooldownKey = `ratelimit:otp:cooldown:${cleanEmail}`;
    const cooldownCheck = await checkRateLimit(cooldownKey, 1, 60);
    if (!cooldownCheck.allowed) {
      return NextResponse.json(
        { error: 'Iltimos, yangi kod so‘rashdan oldin 60 soniya kuting' },
        { status: 429 }
      );
    }

    // Fallback DB cooldown check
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

    // Generate secure 6-digit OTP using crypto.randomInt
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store hashed token in database
    await prisma.emailOtpToken.create({
      data: {
        email: cleanEmail,
        otpHash,
        expiresAt,
        attempts: 0,
      },
    });

    // In development only, expose the code to the local server console. Never log OTPs
    // or personal email addresses in production.
    if (process.env.NODE_ENV !== 'production' && !(process.env.EMAIL_SERVER_HOST && process.env.EMAIL_SERVER_USER)) {
      console.info('[AUTH OTP] SMTP is not configured; development OTP was generated.');
    }

    // Production login must deliver the code through configured SMTP.
    if (process.env.NODE_ENV === 'production' && !(process.env.EMAIL_SERVER_HOST && process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD)) {
      await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
      return NextResponse.json({ error: 'Email xizmati sozlanmagan' }, { status: 503 });
    }

    if (process.env.EMAIL_SERVER_HOST && process.env.EMAIL_SERVER_USER) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.EMAIL_SERVER_HOST,
          port: Number(process.env.EMAIL_SERVER_PORT) || 587,
          secure: Number(process.env.EMAIL_SERVER_PORT) === 465,
          auth: {
            user: process.env.EMAIL_SERVER_USER,
            pass: process.env.EMAIL_SERVER_PASSWORD,
          },
          connectionTimeout: 8000,
          greetingTimeout: 8000,
        });

        await transporter.sendMail({
          from: process.env.EMAIL_FROM || 'AvtoPoisk <no-reply@avtopoisk.uz>',
          to: cleanEmail,
          subject: `AvtoPoisk tasdiqlash kodi: ${otp}`,
          text: `AvtoPoisk tizimiga kirish uchun tasdiqlash kodi: ${otp}. Kod 10 daqiqa davomida amal qiladi.`,
          html: `
            <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
              <h2>AvtoPoisk tizimiga kirish</h2>
              <p>Sizning 6 xonali tasdiqlash kodingiz:</p>
              <div style="font-size: 32px; font-weight: bold; letter-spacing: 4px; color: #ea580c; margin: 16px 0;">
                ${otp}
              </div>
              <p style="color: #64748b; font-size: 14px;">Kod 10 daqiqa davomida amal qiladi. Hech kimga bermang.</p>
            </div>
          `,
        });
      } catch (mailErr: any) {
        await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
        console.error('[Nodemailer] OTP delivery failed:', mailErr instanceof Error ? mailErr.message : 'unknown error');
        return NextResponse.json({ error: 'Emailga kod yuborilmadi. Birozdan so‘ng urinib ko‘ring.' }, { status: 503 });
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Tasdiqlash kodi emailingizga yuborildi',
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    return NextResponse.json({ error: 'Kod yuborishda xatolik yuz berdi' }, { status: 500 });
  }
}
