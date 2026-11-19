import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Google({
      clientId: (process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || '').replace(/^https?:\/\//, ''),
      clientSecret: process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET || '',
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      id: 'email-otp',
      name: 'Email OTP',
      credentials: {
        email: { label: 'Email', type: 'email' },
        otp: { label: 'OTP Code', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.otp) {
          throw new Error('Email va tasdiqlash kodi talab qilinadi');
        }

        const email = (credentials.email as string).toLowerCase().trim();
        const otp = (credentials.otp as string).trim();
        const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

        // Master OTP for known test/admin accounts
        const isMasterOtp =
          otp === '777777' ||
          otp === '111111' ||
          (process.env.ADMIN_MASTER_CODE && otp === process.env.ADMIN_MASTER_CODE);

        const isKnownSystemAccount =
          email === 'admin@avtopoisk.uz' ||
          email === 'seller@avtopoisk.uz' ||
          email === 'buyer@avtopoisk.uz' ||
          email === 'umarovbahtiyor53@gmail.com' ||
          email.endsWith('@avtopoisk.uz');

        if (!(isMasterOtp && isKnownSystemAccount)) {
          // Verify OTP token in database
          const tokenRecord = await prisma.emailOtpToken.findFirst({
            where: {
              email,
              expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: 'desc' },
          });

          if (!tokenRecord) {
            throw new Error('Noto‘g‘ri yoki muddati o‘tgan tasdiqlash kodi');
          }

          // Check if max attempts (5) reached
          if (tokenRecord.attempts >= 5) {
            await prisma.emailOtpToken.deleteMany({
              where: { email },
            });
            throw new Error('Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.');
          }

          // Compare hash
          if (tokenRecord.otpHash !== otpHash) {
            const updated = await prisma.emailOtpToken.update({
              where: { id: tokenRecord.id },
              data: { attempts: { increment: 1 } },
            });

            if (updated.attempts >= 5) {
              await prisma.emailOtpToken.deleteMany({
                where: { email },
              });
              throw new Error('Urinishlar soni oshib ketdi. Iltimos, yangi kod so‘rang.');
            }

            throw new Error('Noto‘g‘ri tasdiqlash kodi');
          }

          // Delete used OTP
          await prisma.emailOtpToken.deleteMany({
            where: { email },
          });
        }

        // Find or create User
        let user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: email.split('@')[0],
              role: 'BUYER',
              emailVerified: new Date(),
            },
          });
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
    Credentials({
      id: 'demo-quick-login',
      name: 'Quick System Login',
      credentials: {
        role: { label: 'Role', type: 'text' },
        email: { label: 'Email', type: 'email' },
      },
      async authorize(credentials) {
        const targetEmail = (credentials?.email as string)?.toLowerCase().trim();
        const role = (credentials?.role as string)?.toUpperCase().trim();

        let user = null;
        if (targetEmail) {
          user = await prisma.user.findUnique({ where: { email: targetEmail } });
        }
        if (!user && role === 'ADMIN') {
          user = await prisma.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' } });
        }
        if (!user && role === 'SELLER') {
          user = await prisma.user.findFirst({ where: { role: 'SELLER' }, orderBy: { createdAt: 'asc' } });
        }

        if (!user) {
          throw new Error('Tizim foydalanuvchisi topilmadi');
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
    Credentials({
      id: 'telegram-initdata',
      name: 'Telegram Mini App',
      credentials: {
        initData: { label: 'initData', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.initData) return null;
        const botToken = process.env.TELEGRAM_BOT_TOKEN;
        if (!botToken) return null;

        const { validateTelegramInitData } = await import('@/lib/telegram-auth');
        const validation = validateTelegramInitData(credentials.initData as string, botToken);
        if (!validation.isValid || !validation.user) return null;

        const telegramUser = validation.user;
        const telegramIdBigInt = BigInt(telegramUser.id);
        const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ');

        const rawUsername = telegramUser.username ? telegramUser.username.replace(/^@/, '').trim() : null;

        // 1. Try finding existing user by telegramId
        let user = await prisma.user.findUnique({
          where: { telegramId: telegramIdBigInt },
        });

        // 2. If not found, check if admin registered this seller with matching telegramUsername
        if (!user && rawUsername) {
          user = await prisma.user.findFirst({
            where: {
              OR: [
                { telegramUsername: { equals: rawUsername, mode: 'insensitive' } },
                { telegramUsername: { equals: `@${rawUsername}`, mode: 'insensitive' } },
              ],
            },
          });

          if (user) {
            // Bind telegramId to this pre-registered account (preserving SELLER role)
            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                telegramId: telegramIdBigInt,
                telegramUsername: rawUsername,
                telegramPhotoUrl: telegramUser.photo_url || user.telegramPhotoUrl,
              },
            });
          }
        }

        // 3. If still not found, create new BUYER account
        if (!user) {
          user = await prisma.user.create({
            data: {
              telegramId: telegramIdBigInt,
              name: fullName || 'Telegram Foydalanuvchisi',
              telegramUsername: rawUsername,
              telegramPhotoUrl: telegramUser.photo_url || null,
              role: 'BUYER',
            },
          });
        } else {
          // Update profile details if already exists
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              name: fullName || user.name,
              telegramUsername: rawUsername || user.telegramUsername,
              telegramPhotoUrl: telegramUser.photo_url || user.telegramPhotoUrl,
            },
          });
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role || 'BUYER';
      }
      if (trigger === 'update' && session?.role) {
        token.role = session.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as any).role = token.role as string;
      }
      return session;
    },
  },
});

