import { Bot, InlineKeyboard } from 'grammy';

const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
export const bot = new Bot(botToken);

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://avtopoisk.uz';

// /start command handler
bot.command('start', async (ctx) => {
  const keyboard = new InlineKeyboard()
    .webApp("🚀 AvtoPoisk Mini App-ni ochish", APP_URL)
    .row()
    .url("💬 Qo'llab-quvvatlash", "https://t.me/avtopoisk_support");

  await ctx.reply(
    `Assalomu alaykum, <b>${ctx.from?.first_name || 'Foydalanuvchi'}</b>!\n\n` +
    `<b>AvtoPoisk</b> — O'zbekistondagi barcha avtomobil ehtiyot qismlarini topish va sotish platformasi.\n\n` +
    `👇 Qismlarni qidirish yoki narx taklif qilish uchun Mini App-ni oching:`,
    {
      parse_mode: 'HTML',
      reply_markup: keyboard,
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

/**
 * Dispatches Telegram message to matching seller with Inline WebApp button
 */
export async function notifySellersAboutPartRequest(params: PartRequestNotificationParams) {
  try {
    const offerUrl = `${APP_URL}/requests/${params.requestId}?action=offer`;
    const keyboard = new InlineKeyboard().webApp(
      "💰 Narx taklif qilish (Mini App)",
      offerUrl
    );

    const conditionText =
      params.condition === 'NEW'
        ? 'Yangi'
        : params.condition === 'USED'
        ? 'Ishlatilgan (B/U)'
        : params.condition === 'ORIGINAL'
        ? 'Original GM/OEM'
        : 'Har qanday';

    const text =
      `🔔 <b>Yangi ehtiyot qism so'rovi!</b>\n\n` +
      `🚗 <b>Avtomobil:</b> ${params.carBrand} ${params.carModel}${params.year ? ` (${params.year}-yil)` : ''}\n` +
      `🔧 <b>Qism:</b> ${params.partName}\n` +
      `⚙️ <b>Talab qilingan holat:</b> ${conditionText}\n` +
      `📍 <b>Hudud:</b> ${params.region || "Ko'rsatilmagan"}\n\n` +
      `<i>Agar ushbu qism sizda mavjud bo'lsa, xaridorga narx taklif qiling:</i>`;

    await bot.api.sendMessage(params.sellerTelegramId.toString(), text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  } catch (error: any) {
    // If seller blocked bot (HTTP 403), log and silently continue
    if (error?.error_code === 403) {
      console.warn(`Seller ${params.sellerTelegramId} has blocked the bot`);
    } else {
      console.error(`Failed to send Telegram notification to ${params.sellerTelegramId}:`, error);
    }
  }
}

