import { NextRequest, NextResponse } from 'next/server';
import { webhookCallback } from 'grammy';
import { bot } from '@/lib/telegram-bot';

const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;

export async function POST(req: NextRequest) {
  // Validate secret token if configured
  if (secretToken) {
    const receivedHeader = req.headers.get('x-telegram-bot-api-secret-token');
    if (receivedHeader !== secretToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }
  }

  return webhookCallback(bot, 'std/http')(req);
}

