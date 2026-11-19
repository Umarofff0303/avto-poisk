import { Bot, InlineKeyboard, Keyboard } from 'grammy';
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

  // Ensure persistent chat menu button is set for this user
  try {
    await ctx.setChatMenuButton({
      menu_button: {
        type: 'web_app',
        text: '🚀 AvtoPoisk',
        web_app: { url: APP_URL },
      },
    });
  } catch (menuErr) {
    console.warn('Failed to set chat menu button for user:', menuErr);
  }

  const inlineKeyboard = new InlineKeyboard()
    .webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL)
    .row()
    .webApp('🔍 Ehtiyot qismlar qidiruvi', `${APP_URL}/`)
    .webApp('🏪 Do‘kon ochish', `${APP_URL}/seller/register`)
    .row()
    .url('💬 Qo‘llab-quvvatlash (Operator)', 'https://t.me/avtopoisk_support');

  let greetingText =
    `🏎️ <b>AVTOPOISK — O‘zbekiston Avto Ehtiyot Qismlari Ekotizimi</b>\n` +
    `══════════════════════════════\n` +
    `Assalomu alaykum, <b>${ctx.from?.first_name || 'Foydalanuvchi'}</b>!\n\n` +
    `Avtomobilingiz uchun barcha turdagi original va sifatli ehtiyot qismlarni eng maqbul narxlarda toping yoki do‘koningiz ehtiyot qismlarini soting.\n\n` +
    `⚡ <b>Asosiy imkoniyatlar:</b>\n` +
    `• 🔍 <b>Smart Qidiruv:</b> OEM kod, qism nomi yoki VIN orqali\n` +
    `• 🚗 <b>Barcha brendlar:</b> Chevrolet, BYD, Daewoo, Hyundai, Kia, Chery, Toyota\n` +
    `• 📡 <b>Jonli So‘rov:</b> Detal topilmasa so‘rov qoldiring — sotuvchilar darhol narx taklif qiladi\n` +
    `• 💱 <b>2 ta valyuta:</b> So‘m va USD da avtomatik hisob-kitob\n` +
    `• 🏪 <b>Sotuvchilar uchun:</b> Rasmiy shartnoma, CSV yuklash va bot orqali tezkor narx berish\n\n`;

  if (boundUser) {
    greetingText +=
      `✅ <b>Akkaunt muvaffaqiyatli bog‘landi!</b>\n` +
      `Siz tizimga <b>${boundUser.role === 'SELLER' ? 'SOTUVCHI (SELLER)' : 'XARIDOR'}</b> sifatida ulandingiz.\n\n`;
  }

  greetingText += `👇 <b>Ilovani ishga tushirish uchun quyidagi tugmani bosing:</b>`;

  await ctx.reply(greetingText, {
    parse_mode: 'HTML',
    reply_markup: inlineKeyboard,
  });
});

// Shortcut commands for instant access
bot.command(['app', 'mini', 'open', 'web'], async (ctx) => {
  await ctx.reply(`🏎️ <b>AvtoPoisk Mini App</b>-ni to‘liq ekranda ochish uchun quyidagi tugmani bosing:`, {
    parse_mode: 'HTML',
    reply_markup: new InlineKeyboard().webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL),
  });
});

bot.command('search', async (ctx) => {
  await ctx.reply(`🔍 <b>Ehtiyot qismlarni qidirish</b> uchun qidiruv terminalini oching:`, {
    parse_mode: 'HTML',
    reply_markup: new InlineKeyboard().webApp('🔍 Qidiruv terminali', `${APP_URL}/`),
  });
});

bot.command('help', async (ctx) => {
  await ctx.reply(
    `🛠️ <b>AvtoPoisk Yordam Markazi</b>\n\n` +
      `• <b>Mini App ochish:</b> Pastdagi "🚀 AvtoPoisk" menyu tugmasini yoki /app komandasini bosing\n` +
      `• <b>Sotuvchi bo‘lish:</b> Do‘koningizni ro‘yxatdan o‘tkazish uchun /start orqali "Do‘kon ochish" ga o‘ting\n` +
      `• <b>Savollar yoki takliflar:</b> @avtopoisk_support`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .webApp('🚀 Ilovani ochish', APP_URL)
        .url('💬 Operatorga yozish', 'https://t.me/avtopoisk_support'),
    }
  );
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
        `<i>Masalan: <code>250000</code> yoki <code>20$</code> yoki <code>250000 so'm, original yangi</code></i>\n\n` +
        `💡 <i>Shuningdek, narxni izoh sifatida yozib, qism rasmini ham yuborishingiz mumkin!</i>`,
      { parse_mode: 'HTML' }
    );
  } catch (err) {
    console.error('Error handling offer callback query:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' });
  }
});

// Internal helper to process offer submission with debounce and photo/comment support
async function processBotOfferSubmission(
  ctx: any,
  telegramId: number,
  requestId: string,
  rawText: string,
  photoFileId?: string
) {
  const redis = getRedisClient();

  // Debounce protection: max 1 offer submission every 5 seconds to prevent spamming buyer
  if (redis) {
    const throttleKey = `tg:throttle:offer:${telegramId}:${requestId}`;
    const isThrottled = await redis.get(throttleKey).catch(() => null);
    if (isThrottled) {
      await ctx.reply('⏳ Iltimos, biroz kuting. Ketma-ket tez taklif yuborishdan saqlaning (5 soniya).');
      return;
    }
    await redis.set(throttleKey, '1', 'EX', 5).catch(() => null);
  }

  // Parse entered price & optional comment
  let parsed;
  try {
    parsed = parseOfferPrice(rawText);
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
      include: { buyer: true, carModel: { include: { brand: true } } },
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

    const offerImages = photoFileId ? [`telegram:${photoFileId}`] : undefined;
    const comment = parsed.comment || null;

    let offer;
    if (existingOffer) {
      offer = await prisma.requestOffer.update({
        where: { id: existingOffer.id },
        data: {
          priceUzs,
          priceUsd,
          ...(comment ? { comment } : {}),
          ...(offerImages ? { images: offerImages } : {}),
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
          comment,
          images: offerImages || [],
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
          comment: offer.comment,
          images: offer.images,
          sellerName: seller.name || 'Sotuvchi',
          createdAt: offer.createdAt,
        },
      },
    });

    // Notify buyer via Telegram if linked
    if (partRequest.buyer?.telegramId) {
      notifyBuyerAboutOffer({
        buyerTelegramId: partRequest.buyer.telegramId,
        requestId,
        partName: partRequest.partName,
        carBrand: partRequest.carModel?.brand?.name,
        carModel: partRequest.carModel?.name || partRequest.carModelName,
        priceUzs,
        priceUsd,
        sellerName: seller.name || 'Sotuvchi',
        condition: 'Mavjud',
        comment: offer.comment,
      }).catch((tgErr) => console.error('Error notifying buyer via Telegram:', tgErr));
    }

    const currencyLabel = parsed.currency === 'USD' ? '$' : 'so‘m';
    const commentText = offer.comment ? `\n📝 <b>Izoh:</b> ${offer.comment}` : '';
    const photoText = offer.images?.length ? '\n📷 <i>(Rasm ilova qilindi)</i>' : '';

    await ctx.reply(
      `✅ <b>Taklifingiz muvaffaqiyatli qabul qilindi!</b>\n\n` +
        `🔧 <b>Qism:</b> ${partRequest.partName}\n` +
        `💰 <b>Narx:</b> ${parsed.amount.toLocaleString('uz-UZ')} ${currencyLabel}` +
        commentText +
        photoText +
        `\n\nXaridor taklifingizni qabul qilsa yoki bog‘lansa, sizga xabar yetkaziladi.`,
      { parse_mode: 'HTML' }
    );
  } catch (dbErr) {
    console.error('Error submitting offer via Telegram bot:', dbErr);
    await ctx.reply('Taklifni saqlashda xatolik yuz berdi. Iltimos, qayta urinib ko‘ring.');
  }
}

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

  await processBotOfferSubmission(ctx, telegramId, requestId, text);
});

// 4. Photo and media handler: processes offer photo if pending, or guides to Mini App
bot.on(['message:photo', 'message:document'], async (ctx) => {
  const telegramId = ctx.from?.id;
  const redis = getRedisClient();
  let requestId: string | null = null;

  if (telegramId && redis) {
    try {
      requestId = await redis.get(`tg:offer:${telegramId}`);
    } catch {}
  }

  // If seller is in offer submission flow and sends photo
  if (requestId && telegramId && ctx.message?.photo) {
    const photos = ctx.message.photo;
    const largestPhoto = photos[photos.length - 1];
    const caption = ctx.message.caption?.trim();

    if (caption) {
      await processBotOfferSubmission(ctx, telegramId, requestId, caption, largestPhoto.file_id);
      return;
    } else {
      await ctx.reply(
        '📷 <b>Rasm qabul qilindi!</b>\n\nIltimos, ushbu rasmga narx yozib yuboring (Masalan: <code>250000 so‘m</code> yoki <code>20$ Yangi GM</code>):',
        { parse_mode: 'HTML' }
      );
      return;
    }
  }

  await ctx.reply(
    `📷 <b>Rasmingiz qabul qilindi!</b>\n\n` +
      `Ushbu ehtiyot qismini qidirish, e’lon berish yoki rasmli so‘rov qoldirish uchun quyidagi tugma orqali AvtoPoisk Mini App-ni oching:`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard().webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL),
    }
  );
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

export interface BuyerOfferNotificationParams {
  buyerTelegramId: bigint | string | number;
  requestId: string;
  partName: string;
  carBrand?: string | null;
  carModel?: string | null;
  priceUzs: number;
  priceUsd: number;
  sellerName?: string | null;
  condition?: string | null;
  comment?: string | null;
}

export interface SellerOfferAcceptedNotificationParams {
  sellerTelegramId: bigint | string | number;
  requestId: string;
  partName: string;
  carName?: string | null;
  priceUzs: number;
  priceUsd: number;
  buyerPhone?: string | null;
  buyerName?: string | null;
}

/**
 * Dispatches Telegram notification to buyer when a new offer is placed.
 */
export async function notifyBuyerAboutOffer(params: BuyerOfferNotificationParams) {
  if (!isBotConfigured) {
    console.log('[BOT DISABLED] Skipping buyer notification for request', params.requestId);
    return;
  }

  try {
    const requestUrl = `${APP_URL}/requests/${params.requestId}`;
    const keyboard = new InlineKeyboard().webApp('📱 Taklifni ko‘rish va tanlash', requestUrl);

    const conditionText =
      params.condition === 'NEW'
        ? 'Yangi'
        : params.condition === 'USED'
        ? 'Ishlatilgan (B/U)'
        : params.condition === 'ORIGINAL'
        ? 'Original GM/OEM'
        : 'Mavjud';

    const text =
      `🔔 <b>So‘rovingizga yangi narx taklifi tushdi!</b>\n\n` +
      `🔧 <b>Qism:</b> ${params.partName}${params.carModel ? ` (${params.carBrand || ''} ${params.carModel})` : ''}\n` +
      `💰 <b>Narx:</b> <b>${params.priceUzs.toLocaleString('uz-UZ')} so‘m</b> ($${params.priceUsd})\n` +
      `⚙️ <b>Holat:</b> ${conditionText}\n` +
      `👤 <b>Sotuvchi:</b> ${params.sellerName || 'AvtoPoisk sotuvchisi'}` +
      (params.comment ? `\n📝 <b>Izoh:</b> ${params.comment}` : '') +
      `\n\n<i>Taklifni ko‘rish, sotuvchi bilan bog‘lanish yoki taklifni tasdiqlash uchun quyidagi tugmani bosing:</i>`;

    await bot.api.sendMessage(params.buyerTelegramId.toString(), text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  } catch (error: any) {
    console.error(`Failed to send Telegram notification to buyer ${params.buyerTelegramId}:`, error);
  }
}

/**
 * Dispatches celebratory notification to seller when their offer is chosen.
 */
export async function notifySellerOfferAccepted(params: SellerOfferAcceptedNotificationParams) {
  if (!isBotConfigured) {
    console.log('[BOT DISABLED] Skipping seller accepted notification for request', params.requestId);
    return;
  }

  try {
    const requestUrl = `${APP_URL}/requests/${params.requestId}`;
    const keyboard = new InlineKeyboard().webApp('📱 So‘rov tafsilotlari', requestUrl);

    const text =
      `🎉 <b>TABRIKLAYMIZ! Taklifingiz qabul qilindi!</b>\n\n` +
      `🔧 <b>Qism:</b> ${params.partName}${params.carName ? ` (${params.carName})` : ''}\n` +
      `💰 <b>Kelishilgan narx:</b> <b>${params.priceUzs.toLocaleString('uz-UZ')} so‘m</b> ($${params.priceUsd})\n\n` +
      `👤 <b>Xaridor:</b> ${params.buyerName || 'Xaridor'}\n` +
      (params.buyerPhone ? `📞 <b>Telefon:</b> <code>${params.buyerPhone}</code>\n` : '') +
      `\n<i>Iltimos, xaridor bilan bog‘lanib, tovar yetkazib berish yoki olib ketish shartlarini kelishib oling!</i>`;

    await bot.api.sendMessage(params.sellerTelegramId.toString(), text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  } catch (error: any) {
    console.error(`Failed to send Telegram notification to seller ${params.sellerTelegramId}:`, error);
  }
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
