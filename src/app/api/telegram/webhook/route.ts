import { NextRequest, NextResponse } from 'next/server';
import { webhookCallback } from 'grammy';
import { bot } from '@/lib/telegram-bot';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;

  if (!secretToken) {
    console.error('[Telegram Webhook] TELEGRAM_WEBHOOK_SECRET is not configured');
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
  }

  const receivedHeader = req.headers.get('x-telegram-bot-api-secret-token');
  if (!receivedHeader) {
    return NextResponse.json({ error: 'Missing secret token header' }, { status: 401 });
  }

  const secretBuffer = Buffer.from(secretToken);
  const headerBuffer = Buffer.from(receivedHeader);

  // Timing-safe comparison against timing attacks
  if (
    secretBuffer.length !== headerBuffer.length ||
    !crypto.timingSafeEqual(secretBuffer, headerBuffer)
  ) {
    return NextResponse.json({ error: 'Invalid secret token' }, { status: 403 });
  }

  return webhookCallback(bot, 'std/http')(req);
}

