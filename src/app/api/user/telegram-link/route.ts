import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildTelegramLinkUrl, createTelegramLinkToken } from '@/lib/telegram-account-link';
import { checkRateLimit } from '@/lib/redis';

export async function POST() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Akkauntingizga kiring' }, { status: 401 });
  }

  const limit = await checkRateLimit(`telegram-link:${userId}`, 5, 900);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Yangi havola olishdan oldin biroz kuting' }, { status: 429 });
  }

  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim();
  if (!botUsername) {
    return NextResponse.json({ error: 'Telegram bot sozlanmagan' }, { status: 503 });
  }

  const token = createTelegramLinkToken();
  const telegramLinkUrl = buildTelegramLinkUrl(botUsername, token.token);

  await prisma.telegramLinkToken.upsert({
    where: { userId },
    update: { tokenHash: token.tokenHash, expiresAt: token.expiresAt },
    create: { userId, tokenHash: token.tokenHash, expiresAt: token.expiresAt },
  });

  return NextResponse.json({ telegramLinkUrl, expiresAt: token.expiresAt.toISOString() });
}

export async function DELETE() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Akkauntingizga kiring' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, telegramId: true },
  });
  if (!user) {
    return NextResponse.json({ error: 'Akkaunt topilmadi' }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.telegramLinkToken.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: { telegramId: null, telegramUsername: null, telegramPhotoUrl: null },
    }),
  ]);

  return NextResponse.json({ connected: false });
}
