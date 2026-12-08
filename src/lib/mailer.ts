import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/prisma';

export function isMailerConfigured(): boolean {
  return Boolean(
    process.env.EMAIL_SERVER_HOST?.trim() &&
      process.env.EMAIL_SERVER_USER?.trim() &&
      process.env.EMAIL_SERVER_PASSWORD?.trim()
  );
}

/** Unified AVTOPOISK sender address respecting EMAIL_FROM or authenticated SMTP user. */
export function getAvtoPoiskSender(): string {
  const rawFrom = process.env.EMAIL_FROM?.trim() || process.env.EMAIL_SERVER_USER?.trim() || 'noreply@avtopoisk.uz';
  return `"AVTOPOISK" <${rawFrom}>`;
}

function createSmtpTransport() {
  const isGmail = process.env.EMAIL_SERVER_HOST?.includes('gmail');
  return nodemailer.createTransport(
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
}

export async function createAndSendOtpEmail(params: {
  email: string;
  purpose: 'login' | 'recovery';
  name?: string | null;
}): Promise<void> {
  const cleanEmail = params.email.toLowerCase().trim();
  const otp = crypto.randomInt(100000, 999999).toString();
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
  const tokenRecord = await prisma.emailOtpToken.create({
    data: {
      email: cleanEmail,
      otpHash,
      expiresAt,
      attempts: 0,
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n[AVTOPOISK Email Code] (${params.purpose}) ${cleanEmail}: ${otp}\n`);
  }

  const isRecovery = params.purpose === 'recovery';
  const subject = isRecovery
    ? `AVTOPOISK parolni tiklash kodi: ${otp}`
    : `AVTOPOISK tasdiqlash kodi: ${otp}`;
  const intro = isRecovery
    ? `Salom${params.name ? `, ${params.name}` : ''}! Hisobingiz parolini tiklash so‘rovi telefon raqamingiz orqali tasdiqlandi. Yangi parol o‘rnatish uchun quyidagi 6 xonali koddan foydalaning:`
    : 'AvtoPoisk tizimiga kirish uchun quyidagi 6 xonali tasdiqlash kodidan foydalaning:';

  try {
    const transporter = createSmtpTransport();
    await transporter.sendMail({
      from: getAvtoPoiskSender(),
      to: cleanEmail,
      replyTo: process.env.EMAIL_FROM?.trim() || process.env.EMAIL_SERVER_USER,
      subject,
      text: `${intro}\n\nKodingiz: ${otp}\n\nUshbu kod 10 daqiqa amal qiladi. Kodni hech kimga bermang.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff;">
          <div style="margin-bottom: 18px;">
            <h2 style="color: #1D1D1F; margin: 0; font-size: 20px;">AVTOPOISK</h2>
            <p style="color: #86868B; font-size: 13px; margin: 4px 0 0 0;">Avtomobil ehtiyot qismlari platformasi</p>
          </div>
          <p style="color: #334155; font-size: 14px; line-height: 1.55;">
            ${intro}
          </p>
          <div style="background-color: #EEF6FF; border: 2px dashed #2F80ED; border-radius: 8px; padding: 16px; text-align: center; margin: 22px 0;">
            <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #2F80ED;">
              ${otp}
            </span>
          </div>
          <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 0;">
            Kod <b>10 daqiqa</b> amal qiladi. Agar bu so‘rovni siz yubormagan bo‘lsangiz, xatni e’tiborsiz qoldiring.
          </p>
        </div>
      `,
    });
  } catch (err) {
    await prisma.emailOtpToken.delete({ where: { id: tokenRecord.id } }).catch(() => {});
    throw err;
  }
}

export async function verifyAndConsumeEmailOtp(params: {
  email: string;
  otp: string;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const cleanEmail = params.email.toLowerCase().trim();
  const tokenRecord = await prisma.emailOtpToken.findFirst({
    where: { email: cleanEmail, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });

  if (!tokenRecord) {
    return {
      ok: false,
      status: 400,
      error: 'Tasdiqlash kodi noto‘g‘ri yoki muddati o‘tgan. Yangi kod so‘rang.',
    };
  }

  if (tokenRecord.attempts >= 5) {
    await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
    return {
      ok: false,
      status: 429,
      error: 'Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.',
    };
  }

  const otpHash = crypto.createHash('sha256').update(params.otp.trim()).digest('hex');
  if (tokenRecord.otpHash !== otpHash) {
    const updated = await prisma.emailOtpToken.update({
      where: { id: tokenRecord.id },
      data: { attempts: { increment: 1 } },
    });

    if (updated.attempts >= 5) {
      await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
      return {
        ok: false,
        status: 429,
        error: 'Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.',
      };
    }

    return {
      ok: false,
      status: 400,
      error: 'Tasdiqlash kodi noto‘g‘ri. Emaildagi 6 xonali kodni tekshiring.',
    };
  }

  await prisma.emailOtpToken.deleteMany({ where: { email: cleanEmail } });
  return { ok: true };
}
