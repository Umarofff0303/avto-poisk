import { connectBotLogin } from '@/lib/telegram-account-link';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { getAdminCredentialVersion, verifyAdminPassword } from '@/lib/admin-password';
import { getClientIp } from '@/lib/request-ip';
import { verifyTurnstileToken } from '@/lib/cloudflare-turnstile';

export const { handlers, auth, signIn, signOut } = NextAuth({
  // NextAuth must trust the request host behind local dev servers and reverse proxies.
  // Production still requires explicit opt-in through AUTH_TRUST_HOST.
  trustHost: process.env.AUTH_TRUST_HOST === 'true' || process.env.NODE_ENV !== 'production',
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
      id: 'user-password',
      name: 'Email va Parol',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Parol', type: 'password' },
        botInitData: { label: 'Telegram', type: 'text' },
        turnstileToken: { label: 'Turnstile', type: 'text' },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null;
        const submittedEmail = String(credentials.email).trim().toLowerCase();
        const submittedPassword = String(credentials.password);

        const remoteAddress = getClientIp(request.headers);
        const turnstile = await verifyTurnstileToken({
          token: credentials.turnstileToken ? String(credentials.turnstileToken) : null,
          remoteIp: remoteAddress,
        });
        if (!turnstile.ok) return null;

        const rateLimitKey = crypto.createHash('sha256').update(`${submittedEmail}:${remoteAddress}`).digest('hex');
        const attempts = await checkRateLimit(`ratelimit:user-login:${rateLimitKey}`, 10, 900);
        if (!attempts.allowed) return null;

        const adminEmail = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
        const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;
        const credentialVersion = getAdminCredentialVersion(adminEmail, adminPasswordHash);
        const user = await prisma.user.findUnique({ where: { email: submittedEmail } });
        // The configured password bootstraps the account until its first password change.
        if (adminEmail && credentialVersion && submittedEmail === adminEmail && !user?.passwordHash && (!user || user.role === 'ADMIN')) {
          const envPasswordValid = await verifyAdminPassword(submittedPassword, adminPasswordHash);
          if (envPasswordValid) {
            const admin = await prisma.user.upsert({
              where: { email: adminEmail },
              update: {},
              create: { email: adminEmail, name: 'AvtoPoisk Admin', role: 'ADMIN', emailVerified: new Date() },
            });
            const linkedId = credentials.botInitData ? await connectBotLogin(admin, String(credentials.botInitData)) : null;
            if (credentials.botInitData && !linkedId) return null;
            return {
              ...(linkedId ? { linkedTelegramId: linkedId } : {}),
              id: admin.id,
              email: admin.email,
              name: admin.name,
              role: admin.role,
              adminCredentialVersion: credentialVersion,
            };
          }
        }

        if (!user || !user.passwordHash) return null;

        const passwordIsValid = await verifyAdminPassword(submittedPassword, user.passwordHash);
        if (!passwordIsValid) return null;

        const linkedId = credentials.botInitData ? await connectBotLogin(user, String(credentials.botInitData)) : null;
        if (credentials.botInitData && !linkedId) return null;
        return {
          ...(linkedId ? { linkedTelegramId: linkedId } : {}),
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

        // Telegram usernames are public and mutable; only the one-time profile link can connect roles.
        // If the Telegram ID is unknown, create a buyer until the account owner verifies the link.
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
              name: user.name || fullName,
              telegramUsername: rawUsername || user.telegramUsername,
              telegramPhotoUrl: telegramUser.photo_url || user.telegramPhotoUrl,
            },
          });
        }

        return {
          linkedTelegramId: String(telegramIdBigInt),
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async signIn() {
      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.linkedTelegramId = 'linkedTelegramId' in user ? user.linkedTelegramId : undefined;
        token.role = (user as { role?: 'BUYER' | 'SELLER' | 'ADMIN' }).role || 'BUYER';
        token.adminCredentialVersion = (user as { adminCredentialVersion?: string | null }).adminCredentialVersion ?? null;
      }
      if (token.linkedTelegramId && token.id) {
        const linked = await prisma.user.findUnique({ where: { id: String(token.id) }, select: { telegramId: true } });
        if (String(linked?.telegramId) !== token.linkedTelegramId) return null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        // Re-read authorization from the database so role changes take effect immediately,
        // and never trust role values sent through useSession().update().
        const user = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, email: true, name: true },
        });
        const adminEmail = process.env.ADMIN_LOGIN_EMAIL?.trim().toLowerCase();
        const credentialVersion = getAdminCredentialVersion(adminEmail, process.env.ADMIN_PASSWORD_HASH);
        const rotatedEnvAdmin = Boolean(
          token.adminCredentialVersion &&
          adminEmail &&
          user?.email?.toLowerCase() === adminEmail &&
          credentialVersion &&
          token.adminCredentialVersion !== credentialVersion
        );
        const effectiveRole = rotatedEnvAdmin ? 'BUYER' : (user?.role ?? 'BUYER');
        session.user.role = effectiveRole;
        if (user) session.user.name = user.name;
      }
      return session;
    },
  },
});

