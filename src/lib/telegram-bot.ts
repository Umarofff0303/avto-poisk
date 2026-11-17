import { Bot, InlineKeyboard } from 'grammy';
import { prisma } from '@/lib/prisma';
import { getRedisClient } from '@/lib/redis';
import { parseOfferPrice } from '@/lib/offer-parser';
import { publishRealtimeEvent } from '@/lib/realtime';

const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
export const isBotConfigured = Boolean(botToken && botToken.trim() !== '');

export const bot = new Bot(botToken || 'DUMMY_TOKEN_WHEN_DISABLED');

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://avtopoisk.uz';

// 1. /start command handler (supports account binding via deep-link: /start bind_<userId>)
bot.command('start', async (ctx) => {
  const telegramId = ctx.from?.id;
  const username = ctx.from?.username?.replace(/^@/, '').trim();
  const startParam = ctx.match;

  let boundUser = null;

  try {
    // 1.1 Direct deep-link binding: /start bind_<userId>
    if (startParam && startParam.startsWith('bind_') && telegramId) {
      const targetUserId = startParam.replace('bind_', '').trim();
      const user = await prisma.user.findUnique({
        where: { id: targetUserId },
      });

      if (user) {
        boundUser = await prisma.user.update({
          where: { id: user.id },
          data: {
            telegramId: BigInt(telegramId),
            telegramUsername: username || user.telegramUsername,
          },
        });
      }
    }
    // 1.2 Automatic username binding for pre-registered sellers
    else if (username && telegramId) {
      const unlinkedUser = await prisma.user.findFirst({
        where: {
          telegramId: null,
          OR: [
            { telegramUsername: { equals: username, mode: 'insensitive' } },
            { telegramUsername: { equals: `@${username}`, mode: 'insensitive' } },
          ],
        },
      });

      if (unlinkedUser) {
        boundUser = await prisma.user.update({
          where: { id: unlinkedUser.id },
          data: {
            telegramId: BigInt(telegramId),
            telegramUsername: username,
          },
        });
      }
    }
  } catch (err) {
    console.error('[TelegramBot] Start binding error:', err);
  }

  const keyboard = new InlineKeyboard()
    .webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL)
    .row()
    .url('💬 Qo‘llab-quvvatlash', 'https://t.me/avtopoisk_support');

  let greetingText = `Assalomu alaykum, <b>${ctx.from?.first_name || 'Foydalanuvchi'}</b>!\n\n` +
    `<b>AvtoPoisk</b> — O‘zbekistondagi barcha avtomobil ehtiyot qismlarini topish va sotish platformasi.\n\n`;

  if (boundUser) {
    greetingText += `✅ <b>Akkaunt muvaffaqiyatli bog‘landi!</b>\n` +
      `Siz tizimga <b>${boundUser.role === 'SELLER' ? 'SOTUVCHI (SELLER)' : 'XARIDOR'}</b> sifatida ulandingiz.\n\n`;
  }

  greetingText += `👇 Qismlarni qidirish, e‘lon berish yoki narx taklif qilish uchun Mini App-ni oching:`;

  await ctx.reply(greetingText, {
    parse_mode: 'HTML',
    reply_markup: keyboard,
  });
});

// 2. Callback query handler: "💰 Narx taklif qilish" inline button click
bot.callbackQuery(/^offer:(.+)$/, async (ctx) => {
  const requestId = ctx.match[1];
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    // Check if part request is still open
    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
      include: {
        carModel: {
          include: { brand: true },
        },
      },
    });

    if (!partRequest || partRequest.status !== 'OPEN') {
      await ctx.answerCallbackQuery({
        text: 'Ushbu so‘rov allaqachon yopilgan yoki mavjud emas',
        show_alert: true,
      });
      return;
    }

    // Set interactive offer state in Redis (TTL: 10 minutes)
    const redis = getRedisClient();
    if (redis) {
      await redis.set(`tg:offer:${telegramId}`, requestId, 'EX', 600);
    }

    await ctx.answerCallbackQuery();
    await ctx.reply(
      `💬 <b>"${partRequest.partName}"</b> (${partRequest.carModel?.brand?.name || ''} ${partRequest.carModel?.name || ''}) uchun taklif qilmoqchi bo‘lgan narxingizni yozing:\n\n` +
        `<i>Masalan: <code>250000</code> yoki <code>20$</code> yoki <code>250000 so'm</code></i>`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.error('Error handling offer callback query:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' });
  }
});

// 3. Message text handler: receives price reply from seller
bot.on('message:text', async (ctx, next) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return next(); // Skip bot commands

  const telegramId = ctx.from?.id;
  if (!telegramId) return next();

  const redis = getRedisClient();
  let requestId: string | null = null;
  if (redis) {
    try {
      requestId = await redis.get(`tg:offer:${telegramId}`);
    } catch {}
  }

  // If seller does not have an active offer prompt pending, pass to next middleware
  if (!requestId) {
    return next();
  }

  // Parse entered price
  let parsed;
  try {
    parsed = parseOfferPrice(text);
  } catch (err: any) {
    await ctx.reply(`⚠️ ${err.message}`);
    return;
  }

  try {
    // Verify seller user account
    const seller = await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!seller) {
      await ctx.reply(
        `⚠️ Telegram profilingiz AvtoPoisk akkauntingizga bog‘lanmagan.\n` +
          `Iltimos, avval Mini App orqali tizimga kiring:`,
        {
          reply_markup: new InlineKeyboard().webApp('🚀 AvtoPoisk Mini App', APP_URL),
        }
      );
      return;
    }

    // Check request status
    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
    });

    if (!partRequest || partRequest.status !== 'OPEN') {
      if (redis) await redis.del(`tg:offer:${telegramId}`);
      await ctx.reply('❌ Ushbu so‘rov yopilgan yoki qabul qilinmaydi.');
      return;
    }

    // Get exchange rate for dual currency storage
    const config = await prisma.systemConfig.findUnique({ where: { id: 'singleton' } });
    const rate = Number(config?.usdToUzsRate || 12800);

    let priceUzs: number;
    let priceUsd: number;
    if (parsed.currency === 'USD') {
      priceUsd = parsed.amount;
      priceUzs = Math.round(priceUsd * rate);
    } else {
      priceUzs = parsed.amount;
      priceUsd = Math.round((priceUzs / rate) * 100) / 100;
    }

    // Upsert or create RequestOffer record
    const existingOffer = await prisma.requestOffer.findFirst({
      where: { requestId, sellerId: seller.id },
    });

    let offer;
    if (existingOffer) {
      offer = await prisma.requestOffer.update({
        where: { id: existingOffer.id },
        data: {
          priceUzs,
          priceUsd,
        },
      });
    } else {
      offer = await prisma.requestOffer.create({
        data: {
          requestId,
          sellerId: seller.id,
          priceUzs,
          priceUsd,
          condition: 'NEW',
        },
      });
    }

    // Clear active Redis offer state
    if (redis) {
      await redis.del(`tg:offer:${telegramId}`);
    }

    // Dispatch real-time SSE event to buyer
    await publishRealtimeEvent({
      type: 'OFFER_SUBMITTED',
      targetUserIds: partRequest.buyerId ? [partRequest.buyerId] : undefined,
      payload: {
        requestId,
        offer: {
          id: offer.id,
          priceUzs,
          priceUsd,
          currency: parsed.currency,
          sellerName: seller.name || 'Sotuvchi',
          createdAt: offer.createdAt,
        },
      },
    });

    const currencyLabel = parsed.currency === 'USD' ? '$' : 'so‘m';
    await ctx.reply(
      `✅ <b>Taklifingiz muvaffaqiyatli qabul qilindi!</b>\n\n` +
        `🔧 <b>Qism:</b> ${partRequest.partName}\n` +
        `💰 <b>Narx:</b> ${parsed.amount.toLocaleString('uz-UZ')} ${currencyLabel}\n\n` +
        `Xaridor taklifingizni qabul qilsa yoki bog‘lansa, sizga xabar yetkaziladi.`,
      { parse_mode: 'HTML' }
    );
  } catch (dbErr) {
    console.error('Error submitting offer via Telegram bot:', dbErr);
    await ctx.reply('Taklifni saqlashda xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
  }
});

export interface PartRequestNotificationParams {
  sellerTelegramId: bigint | string | number;
  requestId: string;
  partName: string;
  carBrand: string;
  carModel: string;
  year?: number | null;
  condition?: string | null;
  region?: string | null;
}

/**
 * Dispatches Telegram message to matching seller with Inline Callback and WebApp button.
 * Callback data `offer:<requestId>` is well within Telegram's 64-byte limit.
 */
export async function notifySellersAboutPartRequest(params: PartRequestNotificationParams) {
  if (!isBotConfigured) {
    console.log('[BOT DISABLED] Skipping telegram notification for request', params.requestId);
    return;
  }

  try {
    const offerUrl = `${APP_URL}/requests/${params.requestId}?action=offer`;
    const keyboard = new InlineKeyboard()
      .text('💰 Narx taklif qilish', `offer:${params.requestId}`)
      .row()
      .webApp('📱 Mini App-da ko‘rish', offerUrl);

    const conditionText =
      params.condition === 'NEW'
        ? 'Yangi'
        : params.condition === 'USED'
        ? 'Ishlatilgan (B/U)'
        : params.condition === 'ORIGINAL'
        ? 'Original GM/OEM'
        : 'Har qanday';

    const text =
      `🔔 <b>Yangi ehtiyot qism so‘rovi!</b>\n\n` +
      `🚗 <b>Avtomobil:</b> ${params.carBrand} ${params.carModel}${params.year ? ` (${params.year}-yil)` : ''}\n` +
      `🔧 <b>Qism:</b> ${params.partName}\n` +
      `⚙️ <b>Talab qilingan holat:</b> ${conditionText}\n` +
      `📍 <b>Hudud:</b> ${params.region || 'Ko‘rsatilmagan'}\n\n` +
      `<i>Agar ushbu qism sizda mavjud bo‘lsa, to‘g‘ridan-to‘g‘ri botda yoki Mini App orqali narx taklif qiling:</i>`;

    await bot.api.sendMessage(params.sellerTelegramId.toString(), text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  } catch (error: any) {
    // 403: Bot was blocked by user -> mark seller telegramId as null to avoid spamming
    if (error?.error_code === 403) {
      console.warn(`Seller ${params.sellerTelegramId} has blocked the bot. Marking telegram as inactive.`);
      try {
        await prisma.user.updateMany({
          where: { telegramId: BigInt(params.sellerTelegramId) },
          data: { telegramId: null },
        });
      } catch (updateErr) {
        console.error('Failed to clear inactive seller telegramId:', updateErr);
      }
    } else {
      console.error(`Failed to send Telegram notification to ${params.sellerTelegramId}:`, error);
    }
  }
}
