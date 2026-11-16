import { NextRequest, NextResponse } from 'next/server';
import { validateTelegramInitData } from '@/lib/telegram-auth';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { initData } = body;

    if (!initData) {
      return NextResponse.json({ error: 'Missing initData' }, { status: 400 });
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      console.error('TELEGRAM_BOT_TOKEN is not configured');
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const result = validateTelegramInitData(initData, botToken);
    if (!result.isValid || !result.user) {
      return NextResponse.json({ error: result.error || 'Authentication failed' }, { status: 401 });
    }

    const telegramUser = result.user;
    const telegramIdBigInt = BigInt(telegramUser.id);
    const fullName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ');

    // Upsert User by telegramId
    const user = await prisma.user.upsert({
      where: { telegramId: telegramIdBigInt },
      update: {
        name: fullName || undefined,
        telegramUsername: telegramUser.username || null,
        telegramPhotoUrl: telegramUser.photo_url || null,
      },
      create: {
        telegramId: telegramIdBigInt,
        name: fullName || 'Telegram Foydalanuvchisi',
        telegramUsername: telegramUser.username || null,
        telegramPhotoUrl: telegramUser.photo_url || null,
        role: 'BUYER',
      },
    });

    // Format safe response object avoiding BigInt JSON serialization error
    const safeUser = {
      id: user.id,
      name: user.name,
      role: user.role,
      telegramId: user.telegramId?.toString(),
      phone: user.phone,
      region: user.region,
      specializationBrands: user.specializationBrands,
      walletBalance: Number(user.walletBalance),
    };

    return NextResponse.json({ success: true, user: safeUser });
  } catch (error) {
    console.error('Telegram auth error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

