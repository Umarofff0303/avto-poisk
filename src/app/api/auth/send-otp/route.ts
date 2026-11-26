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

    // Never tell the user a code was sent unless a real mail transport is configured.
    if (!(process.env.EMAIL_SERVER_HOST && process.env.EMAIL_SERVER_USER && process.env.EMAIL_SERVER_PASSWORD)) {
      return NextResponse.json({ error: 'Email xizmati vaqtincha ishlamayapti. Administratorga xabar bering.' }, { status: 503 });
    }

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

    // Delete any prior unconsumed tokens for this email to prevent mismatch
    await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });

    // Store hashed token in database
    const tokenRecord = await prisma.emailOtpToken.create({
      data: {
        email: cleanEmail,
        otpHash,
        expiresAt,
        attempts: 0,
      },
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log('\n========================================');
      console.log(`🔑 [AvtoPoisk OTP] Email: ${cleanEmail}`);
      console.log(`🔑 [AvtoPoisk OTP] Kod:   ${otp}`);
      console.log('========================================\n');
    }

    try {
      const isGmail = process.env.EMAIL_SERVER_HOST?.includes('gmail');
      const transporter = nodemailer.createTransport(
        isGmail
          ? {
              service: 'gmail',
              auth: {
                user: process.env.EMAIL_SERVER_USER,
                pass: process.env.EMAIL_SERVER_PASSWORD,
              },
            }
          : {
              host: process.env.EMAIL_SERVER_HOST,
              port: Number(process.env.EMAIL_SERVER_PORT) || 587,
              secure: Number(process.env.EMAIL_SERVER_PORT) === 465,
              auth: {
                user: process.env.EMAIL_SERVER_USER,
                pass: process.env.EMAIL_SERVER_PASSWORD,
              },
              connectionTimeout: 8000,
              greetingTimeout: 8000,
            }
      );

      await transporter.sendMail({
        from: `"AvtoPoisk" <${process.env.EMAIL_SERVER_USER}>`,
        to: cleanEmail,
        replyTo: process.env.EMAIL_SERVER_USER,
        subject: `AvtoPoisk tasdiqlash kodi: ${otp}`,
        text: `AvtoPoisk tizimiga kirish uchun tasdiqlash kodingiz: ${otp}\n\nUshbu kod 10 daqiqa davomida amal qiladi. Kodni hech kimga bermang.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <div style="margin-bottom: 20px;">
              <h2 style="color: #0f172a; margin: 0; font-size: 20px;">AvtoPoisk</h2>
              <p style="color: #64748b; font-size: 14px; margin: 4px 0 0 0;">Avtomobil ehtiyot qismlari bozori</p>
            </div>
            <p style="color: #334155; font-size: 15px; line-height: 1.5;">
              Tizimga kirish uchun quyidagi 6 xonali tasdiqlash kodidan foydalaning:
            </p>
            <div style="background-color: #f8fafc; border: 2px dashed #2F80ED; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0;">
              <span style="font-family: monospace; font-size: 34px; font-weight: 700; letter-spacing: 6px; color: #2F80ED;">
                ${otp}
              </span>
            </div>
            <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
              Ushbu kod <b>10 daqiqa</b> davomida amal qiladi. Agar siz ushbu kodni so‘ramagan bo‘lsangiz, xatni e'tiborsiz qoldiring.
            </p>
          </div>
        `,
      });
    } catch (mailErr: any) {
      await prisma.emailOtpToken.delete({ where: { id: tokenRecord.id } });
      console.error('[Nodemailer] OTP delivery failed:', {
        code: mailErr?.code || 'UNKNOWN',
        command: mailErr?.command || 'UNKNOWN',
        message: mailErr?.message,
        responseCode: typeof mailErr?.responseCode === 'number' ? mailErr.responseCode : null,
      });
      return NextResponse.json({ error: 'Emailga kod yuborilmadi. Iltimos, emailingizni tekshirib qayta urinib ko‘ring.' }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      message: 'Kod emailingizga yuborildi. Xat ko‘rinmasa, Spam/Junk papkasini tekshiring.',
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    return NextResponse.json({ error: 'Kod yuborishda xatolik yuz berdi' }, { status: 500 });
  }
}
