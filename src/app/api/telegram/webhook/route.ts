import { NextRequest, NextResponse } from 'next/server';
import { webhookCallback } from 'grammy';
import { bot } from '@/lib/telegram-bot';

export async function POST(req: NextRequest) {
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;

  // In production, reject unauthenticated webhook requests if secret is missing
  if (process.env.NODE_ENV === 'production' && !secretToken) {
    console.error('TELEGRAM_WEBHOOK_SECRET is not configured in production');
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }

  // Validate secret token if configured
  if (secretToken) {
    const receivedHeader = req.headers.get('x-telegram-bot-api-secret-token');
    if (receivedHeader !== secretToken) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }
  }

  return webhookCallback(bot, 'std/http')(req);
}

