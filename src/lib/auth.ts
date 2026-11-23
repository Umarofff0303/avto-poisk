import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { getAdminCredentialVersion, verifyAdminPassword } from '@/lib/admin-password';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: process.env.AUTH_TRUST_HOST === 'true',
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET || '',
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

        // Verify OTP token in database
        const tokenRecord = await prisma.emailOtpToken.findFirst({
          where: { email, expiresAt: { gt: new Date() } },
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
      id: 'admin-password',
      name: 'Admin password',
      credentials: {
        email: { label: 'Admin login', type: 'email' },
        password: { label: 'Admin paroli', type: 'password' },
      },
      async authorize(credentials, request) {
        const adminEmail = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
        const passwordHash = process.env.ADMIN_PASSWORD_HASH;
        const version = getAdminCredentialVersion(adminEmail, passwordHash);
        if (!adminEmail || !version || !credentials?.email || !credentials?.password) return null;

        const remoteAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
          || request.headers.get('x-real-ip')
          || 'unknown';
        const rateLimitKey = crypto.createHash('sha256').update(`${adminEmail}:${remoteAddress}`).digest('hex');
        const attempts = await checkRateLimit(`ratelimit:admin-login:${rateLimitKey}`, 8, 900);
        if (!attempts.allowed) return null;

        const submittedEmail = String(credentials.email).trim().toLowerCase();
        const emailIsValid = submittedEmail === adminEmail;
        const passwordIsValid = await verifyAdminPassword(String(credentials.password), passwordHash);
        if (!emailIsValid || !passwordIsValid) return null;

        // The configured password is the sole bootstrap credential for the admin account.
        // Its database row is created only after both login and password have matched.
        const user = await prisma.$transaction(async (tx) => {
          const admin = await tx.user.upsert({
            where: { email: adminEmail },
            update: { role: 'ADMIN' },
            create: { email: adminEmail, name: 'AvtoPoisk Admin', role: 'ADMIN', emailVerified: new Date() },
          });
          // Keep one database administrator, matching the configured login identity.
          await tx.user.updateMany({ where: { role: 'ADMIN', id: { not: admin.id } }, data: { role: 'BUYER' } });
          return admin;
        });

        return { id: user.id, email: user.email, name: user.name, role: user.role, authMethod: 'admin-password' };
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
    async signIn({ user, account }) {
      if (account?.provider === 'admin-password') return true;
      if (!user.id) return false;
      const existingUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
      return existingUser?.role !== 'ADMIN';
    },
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role || 'BUYER';
        token.authMethod = account?.provider === 'admin-password' ? 'admin-password' : null;
        token.adminCredentialVersion = account?.provider === 'admin-password'
          ? getAdminCredentialVersion(process.env.ADMIN_LOGIN_EMAIL, process.env.ADMIN_PASSWORD_HASH)
          : null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        // Re-read authorization from the database so role changes and bans take effect
        // immediately, and never trust role values sent through useSession().update().
        const user = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, email: true },
        });
        const adminEmail = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
        const credentialVersion = getAdminCredentialVersion(adminEmail, process.env.ADMIN_PASSWORD_HASH);
        const isAdminPasswordSession = token.authMethod === 'admin-password'
          && Boolean(credentialVersion)
          && token.adminCredentialVersion === credentialVersion
          && user?.email?.toLowerCase() === adminEmail;
        const effectiveRole = user?.role === 'ADMIN' && !isAdminPasswordSession ? 'BUYER' : user?.role ?? 'BUYER';
        (session.user as any).role = effectiveRole;
        (session.user as any).authMethod = isAdminPasswordSession ? 'admin-password' : null;
      }
      return session;
    },
  },
});

