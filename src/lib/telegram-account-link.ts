import { createHash, randomBytes } from 'node:crypto';
import type { User } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export type TelegramLinkedAccount = Pick<
  User,
  'id' | 'role' | 'name' | 'storeName' | 'marketAddress' | 'region' | 'walletBalance'
>;

export type TelegramLinkRedemption =
  | { status: 'linked'; user: TelegramLinkedAccount }
  | { status: 'expired' }
  | { status: 'already_linked' };

export const TELEGRAM_LINK_TOKEN_TTL_MS = 10 * 60 * 1000;

export function createTelegramLinkToken(now = new Date()) {
  const token = randomBytes(24).toString('hex');
  return {
    token,
    tokenHash: hashTelegramLinkToken(token),
    expiresAt: new Date(now.getTime() + TELEGRAM_LINK_TOKEN_TTL_MS),
  };
}

export function hashTelegramLinkToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function buildTelegramLinkUrl(botUsername: string, token: string): string {
  const username = botUsername.trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{5,32}$/.test(username)) {
    throw new Error('Telegram bot nomi sozlanmagan');
  }

  const url = new URL(`https://t.me/${username}`);
  url.searchParams.set('start', `link_${token}`);
  return url.toString();
}

export async function redeemTelegramLinkToken(
  token: string,
  telegramId: number,
  username?: string
): Promise<TelegramLinkRedemption> {
  const tokenHash = hashTelegramLinkToken(token);
  const now = new Date();

  try {
    return await prisma.$transaction(async (transaction) => {
      const link = await transaction.telegramLinkToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          expiresAt: true,
        },
      });
      if (!link) return { status: 'expired' };
      if (link.expiresAt <= now) {
        await transaction.telegramLinkToken.deleteMany({ where: { id: link.id } });
        return { status: 'expired' };
      }

      const telegramIdBigInt = BigInt(telegramId);
      const currentOwner = await transaction.user.findUnique({
        where: { telegramId: telegramIdBigInt },
        select: { id: true },
      });
      if (currentOwner && currentOwner.id !== link.userId) return { status: 'already_linked' };

      const claimed = await transaction.telegramLinkToken.deleteMany({
        where: { id: link.id, tokenHash, expiresAt: { gt: now } },
      });
      if (claimed.count !== 1) return { status: 'expired' };

      const user = await transaction.user.update({
        where: { id: link.userId },
        data: {
          telegramId: telegramIdBigInt,
          ...(username ? { telegramUsername: username } : {}),
        },
        select: {
          id: true,
          role: true,
          name: true,
          storeName: true,
          marketAddress: true,
          region: true,
          walletBalance: true,
        },
      });

      return { status: 'linked', user };
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      return { status: 'already_linked' };
    }
    throw error;
  }
}
