import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Yaroqli email kiriting' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // Rate limiting: check recent OTP requests for this email (cooldown 60s)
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

    // Generate secure 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store hashed token in database
    await prisma.emailOtpToken.create({
      data: {
        email: cleanEmail,
        otpHash,
        expiresAt,
      },
    });

    // Check if external SMTP is configured
    if (process.env.EMAIL_SERVER_HOST && process.env.EMAIL_SERVER_USER) {
      const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_SERVER_HOST,
        port: Number(process.env.EMAIL_SERVER_PORT) || 587,
        auth: {
          user: process.env.EMAIL_SERVER_USER,
          pass: process.env.EMAIL_SERVER_PASSWORD,
        },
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
            <div style="font-size: 32px; font-weight: bold; letter-spacing: 4px; color: #2563eb; margin: 16px 0;">
              ${otp}
            </div>
            <p style="color: #64748b; font-size: 14px;">Kod 10 daqiqa davomida amal qiladi. Hech kimga bermang.</p>
          </div>
        `,
      });
    } else {
      // Console fallback in development mode — immediate zero-cost testing
      console.log(`\n======================================================`);
      console.log(`[DEV EMAIL OTP] Generated OTP for ${cleanEmail}: >>> ${otp} <<<`);
      console.log(`======================================================\n`);
    }

    return NextResponse.json({ success: true, message: 'Tasdiqlash kodi yuborildi' });
  } catch (error) {
    console.error('Send OTP error:', error);
    return NextResponse.json({ error: 'Kod yuborishda xatolik yuz berdi' }, { status: 500 });
  }
}

