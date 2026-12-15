import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  redeemTelegramLinkToken,
  type TelegramLinkedAccount,
} from '@/lib/telegram-account-link';
import { Bot, InlineKeyboard, InputFile, Keyboard } from 'grammy';
import { adjustStock, inventoryPage, sellerKeyboard } from '@/lib/telegram-inventory';
import { prisma } from '@/lib/prisma';
import { queryCatalogDatabase } from '@/lib/catalog-search-service';
import { removeListingFromIndex } from '@/lib/meilisearch';
import { sellerTelegramLink } from '@/lib/catalog';
import { formatSpaceGroupedNumber } from '@/lib/format-price';
import { getRedisClient } from '@/lib/redis';
import { parseOfferPrice } from '@/lib/offer-parser';
import { publishRealtimeEvent } from '@/lib/realtime';
import {
  calculateDistanceKm,
  findNearestMarket,
  parseCoordinatesFromInput,
  getMapNavigationUrls,
  formatStoreLocation,
  UZBEKISTAN_AUTO_MARKETS,
} from '@/lib/geo-map';
import { getFallbackCoordinates } from '@/lib/uzbekistan-locations';

const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
export const isBotConfigured = Boolean(botToken && botToken.trim() !== '');

export const bot = new Bot(botToken || 'DUMMY_TOKEN_WHEN_DISABLED');

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://avtopoisk.uz';
const BOT_LOGIN_URL = new URL('/bot-connect', APP_URL).href;
const BOT_LOGIN_LABEL = '🔐 Saytdagi login bilan kirish';
const BOT_LOGIN_HINT = 'Admin yoki sotuvchi hisobingizni ulash uchun tugmani bosing. Parolni faqat ochilgan AvtoPoisk oynasiga kiriting.';
const BOT_WELCOME_BANNER_PATH = join(process.cwd(), 'public/images/avtopoisk-bot-welcome.png');
const BOT_WELCOME_BANNER_URL = `${APP_URL.replace(/\/$/, '')}/images/avtopoisk-bot-welcome.png?v=2`;
const BOT_WALLPAPER_URL = process.env.TELEGRAM_BG_URL?.trim() || null;

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

// ─────────────────────────────────────────────────────────────────────────────
// PRODUCTION MIDDLEWARE: Duplicate-update protection + Rate limiting
// ─────────────────────────────────────────────────────────────────────────────

/** Middleware 1 — Idempotency guard: drop duplicate Telegram updates (60s TTL) */
bot.use(async (ctx, next) => {
  const updateId = ctx.update?.update_id;
  if (updateId == null) return next();

  const redis = getRedisClient();
  if (!redis) return next();

  try {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    const key = `tg:upd:${updateId}`;
    const result = await redis.set(key, '1', 'EX', 60, 'NX');
    if (result === null) {
      // Already processed — silently drop
      return;
    }
  } catch {
    // Redis unavailable — allow through
  }

  return next();
});

/** Middleware 2 — Per-user rate limiter: max 15 messages per 10 seconds */
bot.use(async (ctx, next) => {
  const telegramId = ctx.from?.id;
  if (!telegramId) return next();

  const redis = getRedisClient();
  if (!redis) return next();

  try {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    const key = `tg:rl:${telegramId}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, 10);
    }
    if (count > 15) {
      // Answer callback queries to clear the spinner before replying
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({ text: '⏳ Biroz kuting...' }).catch(() => null);
      } else {
        await ctx.reply('⏳ Biroz kuting...').catch(() => null);
      }
      return;
    }
  } catch {
    // Redis unavailable — allow through
  }

  return next();
});

// ─────────────────────────────────────────────────────────────────────────────
// DIALOG STATE MACHINE HELPERS
// State format: "idle" | "search_results:{query}:{page}:{sort}" | "awaiting_location:{query}"
// Redis key: tg:state:{telegramId}
// ─────────────────────────────────────────────────────────────────────────────

type DialogState =
  | { type: 'idle' }
  | { type: 'search_results'; query: string; page: number; sort: string }
  | { type: 'awaiting_location'; query: string };

async function getDialogState(telegramId: number): Promise<DialogState> {
  const redis = getRedisClient();
  if (!redis) return { type: 'idle' };
  try {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    const raw = await redis.get(`tg:state:${telegramId}`);
    if (!raw || raw === 'idle') return { type: 'idle' };
    if (raw.startsWith('search_results:')) {
      const parts = raw.split(':');
      // parts[0] = "search_results", parts[1] = query, parts[2] = page, parts[3] = sort
      // Note: query might contain ':', so we join everything except last two
      const sort = parts[parts.length - 1];
      const page = Number(parts[parts.length - 2]);
      const query = parts.slice(1, parts.length - 2).join(':');
      return { type: 'search_results', query, page: isNaN(page) ? 0 : page, sort };
    }
    if (raw.startsWith('awaiting_location:')) {
      const query = raw.slice('awaiting_location:'.length);
      return { type: 'awaiting_location', query };
    }
  } catch {}
  return { type: 'idle' };
}

async function setDialogState(telegramId: number, state: DialogState): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    const key = `tg:state:${telegramId}`;
    let value: string;
    if (state.type === 'idle') {
      value = 'idle';
    } else if (state.type === 'search_results') {
      value = `search_results:${state.query}:${state.page}:${state.sort}`;
    } else {
      value = `awaiting_location:${state.query}`;
    }
    await redis.set(key, value, 'EX', 3600); // 1 hour TTL
  } catch {}
}

async function clearDialogState(telegramId: number): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    if (redis.status === 'wait') await redis.connect().catch(() => {});
    await redis.del(`tg:state:${telegramId}`);
  } catch {}
}

// ─────────────────────────────────────────────────────────────────────────────
// PAGINATION HELPERS
// Callback data format: pg:{base64(query)}:{page}:{sort}
// base64 is used to avoid ':' conflicts in query strings
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 3;

function encodePaginationQuery(query: string): string {
  // Truncate to 30 chars before encoding, as per spec
  const truncated = query.slice(0, 30);
  return Buffer.from(truncated, 'utf8').toString('base64url');
}

function decodePaginationQuery(encoded: string): string {
  try {
    return Buffer.from(encoded, 'base64url').toString('utf8');
  } catch {
    return encoded;
  }
}

function buildPaginationKeyboard(query: string, page: number, sort: string, totalFetched: number): InlineKeyboard {
  const encoded = encodePaginationQuery(query);
  const keyboard = new InlineKeyboard();
  const hasNext = totalFetched === PAGE_SIZE + 1; // we fetch PAGE_SIZE+1 to detect more

  if (page > 0) {
    keyboard.text('⏮ Oldingisi', `pg:${encoded}:${page - 1}:${sort}`);
  }
  if (hasNext) {
    keyboard.text('⏭ Keyingisi', `pg:${encoded}:${page + 1}:${sort}`);
  }

  return keyboard;
}

/**
 * Compact 2x2 persistent bottom Reply Keyboard for quick access.
 */
export function getMainReplyKeyboard() {
  return new Keyboard()
    .text('🔍 Detal qidirish')
    .text('📝 So‘rov qoldirish')
    .row()
    .text('📋 Avto ro‘yxat')
    .text('☎️ Yordam / Aloqa')
    .resized()
    .persistent();
}

/**
 * Registers bot commands with Telegram Bot API so typing "/" displays the menu.
 */
export async function registerBotCommands() {
  if (!isBotConfigured) return;
  try {
    await bot.api.setMyCommands([
      { command: 'start', description: '🚀 Asosiy menyu va xizmatlar' },
      { command: 'search', description: '🔍 Zapchast qidirish (nom, OEM, rusum)' },
      { command: 'nearest', description: '📍 Eng yaqin ehtiyot qismlar do‘konlari' },
      { command: 'app', description: '📱 AvtoPoisk Mini App (Xarita & Katalog)' },
      { command: 'compare', description: '⚖️ Detallarni solishtirish' },
      { command: 'catalog', description: '🚗 Avtomobil brendlari va modellari' },
      { command: 'seller', description: '🏪 Sotuvchilar kabineti / Do‘kon ochish' },
      { command: 'admin', description: '🛡 Admin paneli (faqat admin)' },
      { command: 'login', description: 'Admin yoki sotuvchi sifatida kirish' },
      { command: 'unlink', description: '🔗 Telegram akkauntini uzish' },
      { command: 'help', description: 'ℹ️ Yordam va qo‘llab-quvvatlash' },
    ]);
  } catch (err) {
    console.warn('[TelegramBot] Failed to setMyCommands:', err);
  }
}

export function getRoleStartKeyboard(role: 'BUYER' | 'SELLER' | 'ADMIN'): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .webApp('🔍 Katalog va qidiruv', `${APP_URL}/catalog`)
    .row()
    .webApp('🚘 Mening garajim', `${APP_URL}/garage`)
    .webApp('📋 Avto ro‘yxat', `${APP_URL}/parts-list`)
    .webApp('⚖️ Solishtirish', `${APP_URL}/compare`)
    .row();

  if (role === 'ADMIN') {
    keyboard.webApp('🛡 Admin paneli', `${APP_URL}/admin`);
  } else if (role === 'SELLER') {
    keyboard.append(sellerKeyboard(APP_URL));
  } else {
    keyboard.webApp('📝 So‘rov qoldirish', `${APP_URL}/requests?create=1`)
      .webApp('🏪 Sotuvchi bo‘lish', `${APP_URL}/seller/register`);
  }

  return keyboard.row().text('🔎 Bot ichida tezkor qidirish', 'cmd_search');
}

export interface FormattedListingItem {
  listing: any;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  storeLocation: string;
  mapUrls: ReturnType<typeof getMapNavigationUrls> | null;
}

/**
 * Searches active listings in the database, resolves store locations,
 * and sorts by distance if user coordinates are provided.
 */
export async function searchListingsForBot(params: {
  query: string;
  userCoords?: { lat: number; lng: number } | null;
  limit?: number;
}): Promise<FormattedListingItem[]> {
  const { query, userCoords, limit = 5 } = params;
  const clean = query.trim();
  if (!clean) return [];

  const { records: items } = await queryCatalogDatabase({
    query: clean,
    take: 20,
    orderBy: { createdAt: 'desc' },
  });

  const formatted: FormattedListingItem[] = items.map((item) => {
    let lat = item.seller.latitude ? Number(item.seller.latitude) : null;
    let lng = item.seller.longitude ? Number(item.seller.longitude) : null;

    if (lat === null || lng === null) {
      const parsed = parseCoordinatesFromInput(
        item.seller.locationUrl,
        item.seller.marketAddress || item.seller.marketName || item.seller.region
      );
      if (parsed) {
        lat = parsed.lat;
        lng = parsed.lng;
      } else {
        const fallback = getFallbackCoordinates(item.seller.region || item.seller.marketAddress);
        lat = fallback.lat;
        lng = fallback.lng;
      }
    }

    let distanceKm: number | null = null;
    if (userCoords && lat !== null && lng !== null) {
      distanceKm = calculateDistanceKm(userCoords.lat, userCoords.lng, lat, lng);
    }

    const storeLocation = formatStoreLocation({
      storeName: item.seller.storeName,
      marketName: item.seller.marketName,
      marketRow: item.seller.marketRow,
      shopNumber: item.seller.shopNumber,
      marketAddress: item.seller.marketAddress,
      region: item.seller.region,
    });

    const mapUrls =
      lat !== null && lng !== null
        ? getMapNavigationUrls({
            lat,
            lng,
            title: item.seller.storeName || item.seller.name || 'AvtoPoisk Do‘koni',
          })
        : null;

    return {
      listing: item,
      lat,
      lng,
      distanceKm,
      storeLocation,
      mapUrls,
    };
  });

  if (userCoords) {
    formatted.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      return 0;
    });
  }

  return formatted.slice(0, limit);
}

/**
 * Formats a listing item into a rich message card with details, shop location, price, and actions.
 */
export function formatListingMessage(item: FormattedListingItem): {
  text: string;
  keyboard: InlineKeyboard;
  photoUrl?: string;
} {
  const { listing, storeLocation, distanceKm, mapUrls } = item;
  const conditionLabel = listing.condition === 'USED' ? 'Ishlatilgan (B/U)' : 'Yangi';
  const legacyOrigin = listing.condition === 'ORIGINAL' || listing.condition === 'ANALOG' ? listing.condition : null;
  const originLabel = listing.origin === 'ORIGINAL' || legacyOrigin === 'ORIGINAL' ? ' · Original'
    : listing.origin === 'ANALOG' || legacyOrigin === 'ANALOG' ? ' · Analog' : '';

  const priceNum = Number(listing.priceUzs);
  const priceUzsText = Number.isFinite(priceNum) && priceNum > 0
    ? `${formatSpaceGroupedNumber(priceNum)} so‘m`
    : 'Kelishiladi';
  const priceUsd = Number(listing.priceUsd);
  const priceUsdNote = Number.isFinite(priceNum) && priceNum > 0 && Number.isFinite(priceUsd) && priceUsd > 0
    ? ` ($${priceUsd})`
    : '';
  const sellerStore = listing.seller.storeName || listing.seller.name || 'Avto ehtiyot qismlar do‘koni';
  const phone = listing.seller.phone;
  const username = listing.seller.telegramUsername?.replace(/^@/, '');

  let text =
    `🚗 <b>${escapeHtml(listing.title)}</b>\n` +
    `══════════════════════════════\n` +
    `💰 <b>Narxi:</b> <b>${priceUzsText}</b>${priceUsdNote}\n` +
    `⚙️ <b>Holati:</b> ${conditionLabel}${originLabel}` +
    (listing.oemNumber ? ` | <b>OEM:</b> <code>${escapeHtml(listing.oemNumber)}</code>\n` : '\n') +
    `🏪 <b>Do‘kon:</b> ${escapeHtml(sellerStore)}\n` +
    `📍 <b>Manzil:</b> ${escapeHtml(storeLocation)}\n`;

  if (distanceKm !== null) {
    text += `📏 <b>Masofa:</b> <b>~${distanceKm} km</b> sizdan\n`;
  }

  if (phone) {
    text += `📞 <b>Telefon:</b> <code>${escapeHtml(phone)}</code>\n`;
  }

  if (listing.images && listing.images.length > 0) {
    text += `📷 <b>Rasmlar:</b> ${listing.images.length} ta rasm mavjud\n`;
  }

  if (listing.description) {
    const descShort =
      listing.description.length > 110
        ? listing.description.substring(0, 107) + '...'
        : listing.description;
    text += `📝 <i>${escapeHtml(descShort)}</i>\n`;
  }

  const keyboard = new InlineKeyboard();
  keyboard.webApp('🌐 Batafsil (Mini App)', `${APP_URL}/listings/${listing.id}`);

  if (mapUrls?.yandexUrl) {
    keyboard.url('🗺️ Xaritada ko‘rish', mapUrls.yandexUrl);
  } else if (mapUrls?.googleUrl) {
    keyboard.url('🗺️ Google Xarita', mapUrls.googleUrl);
  }

  const tgInquiryUrl = username
    ? sellerTelegramLink(
        { telegramUsername: username },
        listing.title,
        listing.oemNumber,
        priceUzsText === 'Kelishiladi' ? 'Kelishiladi' : `${formatSpaceGroupedNumber(priceNum)} so'm`
      )
    : null;

  if (phone || tgInquiryUrl) {
    keyboard.row();
    if (phone) {
      keyboard.text('📞 Qo‘ng‘iroq', `call:${listing.id}`);
    }
    if (tgInquiryUrl) {
      keyboard.url('💬 Telegram', tgInquiryUrl);
    }
  }

  let photoUrl: string | undefined;
  if (listing.images && listing.images.length > 0 && typeof listing.images[0] === 'string') {
    const raw = listing.images[0];
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      photoUrl = raw;
    } else if (raw.startsWith('/')) {
      photoUrl = `${APP_URL}${raw}`;
    }
  }

  return { text, keyboard, photoUrl };
}

function roleLabel(role: 'BUYER' | 'SELLER' | 'ADMIN'): string {
  return { BUYER: 'xaridor', SELLER: 'sotuvchi', ADMIN: 'admin' }[role];
}

// 1. /start handler: role-aware navigation and one-time account linking.
bot.command('start', async (ctx) => {
  if (ctx.chat?.type !== 'private') return ctx.reply('Bot bilan shaxsiy chatda davom eting.');
  const telegramId = ctx.from?.id;
  const username = ctx.from?.username?.replace(/^@/, '').trim();
  const startParam = ctx.match;
  let boundUser: TelegramLinkedAccount | null = null;
  let bindingNotice = '';

  try {
    if (startParam?.startsWith('link_') && telegramId) {
      const result = await redeemTelegramLinkToken(startParam.slice('link_'.length), telegramId, username);
      if (result.status === 'linked') {
        boundUser = result.user;
        bindingNotice = `✅ Akkaunt ${roleLabel(result.user.role)} sifatida Telegram botga ulandi.`;
      } else if (result.status === 'already_linked') {
        bindingNotice = '⚠️ Bu Telegram akkaunti boshqa AvtoPoisk profiliga ulangan. Avval o‘sha profilni Telegramdan uzing.';
      } else {
        bindingNotice = '⚠️ Havola eskirgan yoki ishlatilgan. Saytdagi Profil bo‘limidan yangi havola oling.';
      }
    } else if (startParam?.startsWith('bind_')) {
      bindingNotice = '⚠️ Eski havola xavfsizlik sababli o‘chirilgan. Saytdagi Profil bo‘limidan yangi Telegram havolasi oling.';
    }
  } catch (err) {
    console.error('[TelegramBot] Start binding error:', err);
    bindingNotice = '⚠️ Akkauntni ulab bo‘lmadi. Birozdan keyin yangi havola bilan urinib ko‘ring.';
  }

  let account = boundUser;
  if (!account && telegramId) {
    try {
      account = await prisma.user.findUnique({
        where: { telegramId: BigInt(telegramId) },
        select: { id: true, role: true, name: true, storeName: true, marketAddress: true, region: true, walletBalance: true },
      });
    } catch (error) {
      console.error('[TelegramBot] Could not resolve linked account:', error);
    }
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

  // Register bot commands
  registerBotCommands().catch(() => null);

  const role = account?.role ?? 'BUYER';
  const inlineKeyboard = getRoleStartKeyboard(role);
  if (role === 'BUYER') inlineKeyboard.row().webApp(BOT_LOGIN_LABEL, BOT_LOGIN_URL);
  if (!account) {
    inlineKeyboard.row().url('🔗 Xaridor profilini ulash', `${APP_URL}/login?callbackUrl=%2Fprofile`);
  }

  if (BOT_WALLPAPER_URL && /^https?:\/\/|^tg:\/\//i.test(BOT_WALLPAPER_URL)) {
    inlineKeyboard.row().url('🎨 Bot fonini bezash', BOT_WALLPAPER_URL);
  }

  const firstName = escapeHtml(ctx.from?.first_name || 'Foydalanuvchi');
  let greetingText =
    `🏎️ <b>AVTOPOISK — Avto ehtiyot qismlar bozori</b>\n` +
    `Assalomu alaykum, <b>${firstName}</b>!\n\n` +
    `Kerakli ehtiyot qismni nomi, OEM kodi yoki mashina rusumi bo‘yicha shunchaki shu chatga yozing — darhol mavjud e’lonlarni narxi va manzili bilan topib beraman.\n\n`;

  if (bindingNotice) greetingText += `${bindingNotice}\n\n`;
  if (account) greetingText += `🔐 AvtoPoisk rolingiz: <b>${roleLabel(account.role)}</b>.\n\n`;

  greetingText += `👇 <i>Quyidagi bo‘limlardan birini tanlang yoki detal nomini yozib yuboring (masalan: Cobalt old amortizator):</i>`;

  let welcomeCaption =
    `🏎️ <b>AVTOPOISK — Avto ehtiyot qismlar bozori</b>\n\n` +
    `Assalomu alaykum, <b>${firstName}</b>! Kerakli detalni narxi, OEM kodi va yaqin do‘konlari bilan toping.\n\n` +
    `💬 <b>Chatda tezkor qidiruv:</b> shunchaki "Gentra fara" yoki "96473229" deb yozing.`;

  if (bindingNotice) welcomeCaption += `\n${bindingNotice}`;
  if (account) welcomeCaption += `\n🔐 Rol: <b>${roleLabel(account.role)}</b>.`;

  const bannerMedia = existsSync(BOT_WELCOME_BANNER_PATH)
    ? new InputFile(BOT_WELCOME_BANNER_PATH)
    : BOT_WELCOME_BANNER_URL;

  try {
    await ctx.replyWithPhoto(bannerMedia, {
      caption: welcomeCaption,
      parse_mode: 'HTML',
      reply_markup: inlineKeyboard,
    });
  } catch (photoErr) {
    console.warn('[TelegramBot] Failed to send welcome banner:', photoErr);
    await ctx.reply(greetingText, {
      parse_mode: 'HTML',
      reply_markup: inlineKeyboard,
    });
  }

  // Also send compact 2x2 bottom persistent reply keyboard
  try {
    await ctx.reply(
      `💡 <i>Tezkor navigatsiya tugmalari pastda tayyor:</i>`,
      {
        parse_mode: 'HTML',
        reply_markup: getMainReplyKeyboard(),
      }
    );
  } catch (keyboardErr) {
    console.warn('[TelegramBot] Failed to send persistent start keyboard:', keyboardErr);
  }
});

// Shortcut commands for instant access
bot.command(['app', 'mini', 'open', 'web'], async (ctx) => {
  await ctx.reply(`🏎️ <b>AvtoPoisk Mini App</b>-ni to‘liq ekranda ochish uchun quyidagi tugmani bosing:`, {
    parse_mode: 'HTML',
    reply_markup: new InlineKeyboard()
      .webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL)
      .row()
      .webApp('🗺️ Xaritani ochish', `${APP_URL}/?view=map`),
  });
});

bot.command('compare', async (ctx) => {
  await ctx.reply('⚖️ Tanlangan detallarni AvtoPoisk katalogida solishtiring:', {
    reply_markup: new InlineKeyboard().webApp('Solishtirishni ochish', `${APP_URL}/compare`),
  });
});

bot.command('search', async (ctx) => {
  const query = ctx.match?.trim();
  if (query) {
    await executeInChatSearch(ctx, query);
    return;
  }

  await ctx.reply(
    `🔍 <b>Ehtiyot qism qidiruvi:</b>\n\n` +
      `Qidirayotgan qism nomini, OEM kodini yoki avtomobil rusumini yozib yuboring.\n\n` +
      `<i>Masalan:</i>\n` +
      `• <code>Cobalt fara</code>\n` +
      `• <code>Gentra amortizator</code>\n` +
      `• <code>Spark moy filtri</code>\n` +
      `• <code>96473229</code> (OEM kod)\n` +
      `• <code>Damas remen</code>\n\n` +
      `Yoki Mini App qidiruv terminalini oching:`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .webApp('🔍 Qidiruv terminali', `${APP_URL}/`)
        .webApp('🗺️ Xaritada qidirish', `${APP_URL}/?view=map`),
    }
  );
});

bot.command(['nearest', 'bazaar', 'bozor'], async (ctx) => {
  await ctx.reply(
    `📍 <b>Eng yaqin avto ehtiyot qismlar do‘konlarini topish:</b>\n\n` +
      `1️⃣ Pastdagi <b>"📍 Eng yaqin do‘konlar"</b> tugmasini bosib lokatsiyangizni yuboring\n` +
      `2️⃣ Yoki quyidagi asosiy avtomobil bozorlaridan birini tanlang:`,
    {
      parse_mode: 'HTML',
      reply_markup: getBazaarsInlineKeyboard(),
    }
  );
});

bot.command(['catalog', 'brands', 'rusumlar'], async (ctx) => {
  await sendBrandsKeyboard(ctx);
});

bot.command('login', async ctx => {
  if (ctx.chat.type !== 'private') return ctx.reply('Bot bilan shaxsiy chatda /login buyrug‘ini yuboring.');
  await ctx.reply(BOT_LOGIN_HINT, { reply_markup: new InlineKeyboard().webApp(BOT_LOGIN_LABEL, BOT_LOGIN_URL) });
});

bot.command('seller', async (ctx) => {
  await sendSellerMenu(ctx);
});

bot.command('admin', async (ctx) => {
  if (ctx.chat?.type !== 'private') return ctx.reply('Bot bilan shaxsiy chatda davom eting.');
  const telegramId = ctx.from?.id;
  const account = telegramId
    ? await prisma.user.findUnique({
        where: { telegramId: BigInt(telegramId) },
        select: { role: true },
      }).catch(() => null)
    : null;

  if (account?.role !== 'ADMIN') {
    await ctx.reply(
      BOT_LOGIN_HINT,
      { reply_markup: new InlineKeyboard().webApp(BOT_LOGIN_LABEL, BOT_LOGIN_URL) }
    );
    return;
  }

  await ctx.reply('🛡 <b>Admin paneli</b>\nAdmin akkauntingiz bilan ulandingiz.', {
    parse_mode: 'HTML',
    reply_markup: new InlineKeyboard().webApp('Admin panelini ochish', `${APP_URL}/admin`),
  });
});

bot.command('unlink', async (ctx) => {
  if (ctx.chat?.type !== 'private') return ctx.reply('Bot bilan shaxsiy chatda davom eting.');
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  const account = await prisma.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
    select: { id: true, role: true },
  });
  if (!account) {
    await ctx.reply('Bu Telegram akkaunti AvtoPoisk profiliga ulanmagan.');
    return;
  }

  await prisma.$transaction([
    prisma.telegramLinkToken.deleteMany({ where: { userId: account.id } }),
    prisma.user.update({
      where: { id: account.id },
      data: { telegramId: null, telegramUsername: null, telegramPhotoUrl: null },
    }),
  ]);
  await ctx.reply('✅ Telegram ulanishi uzildi. AvtoPoisk profilingiz va rolingiz saqlanib qoldi. Admin yoki sotuvchi sifatida qayta kirish uchun /login ni bosing.');
});

bot.command(['help', 'support', 'aloqa'], async (ctx) => {
  await ctx.reply(
    `🛠️ <b>AvtoPoisk Yordam Markazi</b>\n\n` +
      `• <b>Ehtiyot qism qidirish:</b> Botga to‘g‘ridan-to‘g‘ri detal nomini yozing (masalan: <i>Cobalt fara</i>)\n` +
      `• <b>Eng yaqin do‘konlar:</b> "📍 Eng yaqin do‘konlar" tugmasini bosib lokatsiyangizni yuboring\n` +
      `• <b>Mini App ochish:</b> /app komandasi yoki pastdagi "🚀 AvtoPoisk" tugmasini bosing\n` +
      `• /login — admin yoki sotuvchi sifatida kirish\n` +
      `• <b>Sotuvchi bo‘lish:</b> Do‘koningizni ro‘yxatdan o‘tkazish uchun /seller orqali "Do‘kon ochish" ga o‘ting\n` +
      `• <b>Akkauntni ulash:</b> Saytda Profil bo‘limidan Telegram ulash havolasini oling\n` +
      `• <b>Admin paneli:</b> Bog‘langan admin akkaunt uchun /admin buyrug‘ini yuboring\n` +
      `• <b>Savollar yoki takliflar:</b> @avtopoisk_support`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .webApp('🚀 Ilovani ochish', APP_URL)
        .url('💬 Operatorga yozish', 'https://t.me/avtopoisk_support'),
    }
  );
});

function getBazaarsInlineKeyboard() {
  const keyboard = new InlineKeyboard();
  const markets = UZBEKISTAN_AUTO_MARKETS.slice(0, 8);

  for (let i = 0; i < markets.length; i += 2) {
    const m1 = markets[i];
    const m2 = markets[i + 1];
    keyboard.text(`🏢 ${m1.name.split(' ')[0]}`, `market:${m1.id}`);
    if (m2) {
      keyboard.text(`🏢 ${m2.name.split(' ')[0]}`, `market:${m2.id}`);
    }
    keyboard.row();
  }

  keyboard.webApp('🗺️ Barchasini xaritada ko‘rish', `${APP_URL}/?view=map`);
  return keyboard;
}

async function sendBrandsKeyboard(ctx: any) {
  try {
    const brands = await prisma.carBrand.findMany({
      include: { models: { take: 6 } },
      take: 8,
    });

    const keyboard = new InlineKeyboard();
    for (let i = 0; i < brands.length; i += 2) {
      const b1 = brands[i];
      const b2 = brands[i + 1];
      keyboard.text(`🚗 ${b1.name}`, `brand:${b1.id}`);
      if (b2) {
        keyboard.text(`🚗 ${b2.name}`, `brand:${b2.id}`);
      }
      keyboard.row();
    }
    keyboard.webApp('🚀 Barcha rusumlar (Mini App)', `${APP_URL}/`);

    await ctx.reply(
      `🚗 <b>Avtomobil rusumini tanlang:</b>\n` +
        `Kerakli brendni tanlang va unga mos ehtiyot qismlarni ko‘ring:`,
      {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      }
    );
  } catch (err) {
    console.error('Error fetching brands for bot:', err);
    await ctx.reply('Katalog yuklanmadi. Mini App orqali ko‘ring:', {
      reply_markup: new InlineKeyboard().webApp('🚀 Mini App', APP_URL),
    });
  }
}

async function sendSellerMenu(ctx: any) {
  if (ctx.chat?.type !== 'private') return ctx.reply('Bot bilan shaxsiy chatda davom eting.');
  const telegramId = ctx.from?.id;
  let sellerUser = null;

  if (telegramId) {
    try {
      sellerUser = await prisma.user.findUnique({
        where: { telegramId: BigInt(telegramId) },
      });
    } catch {}
  }

  if (sellerUser?.role === 'ADMIN') {
    await ctx.reply('🛡 <b>Admin paneli</b>\nAdmin akkauntingiz faol.', {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard().webApp('Admin panelini ochish', `${APP_URL}/admin`),
    });
  } else if (sellerUser?.role === 'SELLER') {
    const store = sellerUser.storeName || sellerUser.name || 'Do‘kon';
    const balance = formatSpaceGroupedNumber(Number(sellerUser.walletBalance));
    const address = sellerUser.marketAddress || sellerUser.region || 'Manzil kiritilmagan';
    await ctx.reply(['🏪 ' + store, '💰 ' + balance + ' so‘m', '📍 ' + address].join('\n'), {
      reply_markup: sellerKeyboard(APP_URL),
    });
  } else {
    await ctx.reply(
      `🏪 <b>AvtoPoisk-da o‘z do‘koningizni oching!</b>\n\n` +
        `• Bozor yoki do‘koningizdagi ehtiyot qismlarni minglab xaridorlarga soting\n` +
        `• Excel/CSV orqali tovarlaringizni bir zumda yuklang\n` +
        `• Xaridorlar qidirganda sizning do‘koningiz, manzilingiz va narxlaringiz ko‘rinadi\n` +
        `• Telegram orqali yangi so‘rovlarga zudlik bilan narx taklif qiling\n\n` +
        `Sotuvchi hisobingiz bo‘lsa, sayt logini bilan kiring.`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard()
          .webApp('🏪 Do‘kon ochish (Ro‘yxatdan o‘tish)', `${APP_URL}/seller/register`)
          .row()
          .webApp(BOT_LOGIN_LABEL, BOT_LOGIN_URL)
          .row()
          .url('💬 Savollar bo‘yicha operator', 'https://t.me/avtopoisk_support'),
      }
    );
  }
}

/**
 * Executes in-chat spare parts search for buyer with nearest stores, locations, prices, and images.
 */
export async function executeInChatSearch(ctx: any, query: string) {
  const telegramId = ctx.from?.id;
  const redis = getRedisClient();

  let userCoords: { lat: number; lng: number } | null = null;
  if (redis && telegramId) {
    try {
      const savedLoc = await redis.get(`tg:loc:${telegramId}`);
      if (savedLoc) {
        userCoords = JSON.parse(savedLoc);
      }
    } catch {}
  }

  await ctx.replyWithChatAction?.('typing').catch(() => null);

  const results = await searchListingsForBot({
    query,
    userCoords,
    limit: 4,
  });

  if (results.length === 0) {
    const notFoundText =
      `🔍 <b>"${query}"</b> bo‘yicha hozirda do‘konlar bazasida ehtiyot qism topilmadi.\n\n` +
      `💡 <b>Siz nima qilishingiz mumkin?</b>\n` +
      `1️⃣ <b>Barcha sotuvchilarga Jonli So‘rov yuborish:</b> Bozor va do‘konlardagi barcha sotuvchilarga so‘rov ketadi, ular ushbu detal sizga kerakligini ko‘rib, narx va muddatni bot orqali taklif qilishadi!\n` +
      `2️⃣ <b>Mini App-da qidirish:</b> To‘liq katalog va toifalar orqali qidirib ko‘ring.\n` +
      `3️⃣ Qism nomini yoki OEM kodini boshqacha yozib qayta urinib ko‘ring.`;

    const notFoundKeyboard = new InlineKeyboard()
      .webApp('📝 Sotuvchilarga so‘rov yuborish', `${APP_URL}/requests?create=1&q=${encodeURIComponent(query)}`)
      .row()
      .webApp('🚀 AvtoPoisk Mini App-da qidirish', `${APP_URL}/?q=${encodeURIComponent(query)}`);

    await ctx.reply(notFoundText, {
      parse_mode: 'HTML',
      reply_markup: notFoundKeyboard,
    });
    return;
  }

  const headerText =
    `🔍 <b>"${query}" bo‘yicha topilgan mavjud ehtiyot qismlar:</b>\n` +
    (userCoords
      ? `<i>📍 Sizga eng yaqin do‘konlar bo‘yicha saralandi:</i>\n`
      : `<i>💡 Eng yaqin do‘konlarni ko‘rish uchun pastdagi "📍 Eng yaqin do‘konlar" tugmasini bosing.</i>\n`);

  await ctx.reply(headerText, { parse_mode: 'HTML' });

  for (const item of results) {
    const { text, keyboard, photoUrl } = formatListingMessage(item);

    if (photoUrl) {
      try {
        await ctx.replyWithPhoto(photoUrl, {
          caption: text,
          parse_mode: 'HTML',
          reply_markup: keyboard,
        });
        continue;
      } catch (photoErr) {
        // Fall back to text if photo fails to load
      }
    }

    await ctx.reply(text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
  }

  // Summary action bar
  const summaryKeyboard = new InlineKeyboard()
    .webApp('🗺️ Barchasini Xaritada ko‘rish (Mini App)', `${APP_URL}/?q=${encodeURIComponent(query)}&view=map`)
    .row()
    .webApp('📝 Boshqa qismga so‘rov qoldirish', `${APP_URL}/requests?create=1&q=${encodeURIComponent(query)}`);

  await ctx.reply(
    `📦 Jami <b>${results.length} ta</b> mos detal topildi. Barcha do‘konlar joylashuvini xaritada ko‘rishingiz mumkin:`,
    {
      parse_mode: 'HTML',
      reply_markup: summaryKeyboard,
    }
  );
}

// 2. Location handler: user taps "📍 Eng yaqin do‘konlar" or sends location pin
bot.on(':location', async (ctx) => {
  const telegramId = ctx.from?.id;
  const loc = ctx.message?.location;
  if (!loc || !telegramId) return;

  const lat = loc.latitude;
  const lng = loc.longitude;

  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`tg:loc:${telegramId}`, JSON.stringify({ lat, lng }), 'EX', 86400 * 7);
    } catch (err) {
      console.warn('Failed to cache user location in Redis:', err);
    }
  }

  const nearest = findNearestMarket(lat, lng);
  const marketName = nearest?.market.name || 'Markaziy avtomobil bozori';
  const dist = nearest?.distanceKm ?? null;

  let text =
    `📍 <b>Joylashuvingiz muvaffaqiyatli qabul qilindi!</b>\n\n` +
    `🏢 <b>Sizga eng yaqin avtobozor:</b> <b>${marketName}</b>` +
    (dist !== null ? ` (~${dist} km)\n` : '\n');

  if (nearest?.market.description) {
    text += `📌 <i>${nearest.market.description}</i>\n\n`;
  }

  text +=
    `Endi istalgan ehtiyot qism nomini yozing (masalan: <i>Cobalt fara</i>, <i>Gentra amortizator</i>, <i>Spark filtr</i>, <i>kolodka</i>).\n` +
    `Biz sizga aynan eng yaqin do‘konlardagi mavjud qismlar, rasmlar, manzillar va narxlarni chiqarib beramiz!`;

  const keyboard = new InlineKeyboard()
    .webApp('🗺️ Eng yaqin do‘konlar xaritasi', `${APP_URL}/?sort=nearest&view=map`)
    .row()
    .text('🔍 Zapchast qidirish', 'cmd_search')
    .webApp('🚀 Mini App-ni ochish', APP_URL);

  await ctx.reply(text, {
    parse_mode: 'HTML',
    reply_markup: keyboard,
  });
});

// 3. Callback queries: markets, brands, models, and offer flows
bot.callbackQuery('cmd_search', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(
    `🔍 <b>Ehtiyot qism nomini yozing:</b>\n` +
      `<i>Masalan: Cobalt amortizator, Gentra fara, Tracker radiator, 96473229...</i>`,
    { parse_mode: 'HTML' }
  );
});

bot.callbackQuery('cmd_markets', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(
    `🏢 <b>O‘zbekistondagi asosiy avtomobil bozorlari:</b>\n` +
      `Quyidagi bozorlardan birini tanlang yoki "📍 Eng yaqin do‘konlar" tugmasini bosing:`,
    {
      parse_mode: 'HTML',
      reply_markup: getBazaarsInlineKeyboard(),
    }
  );
});

bot.callbackQuery('cmd_brands', async (ctx) => {
  await ctx.answerCallbackQuery();
  await sendBrandsKeyboard(ctx);
});

bot.callbackQuery(/^market:(.+)$/, async (ctx) => {
  const marketId = ctx.match[1];
  const market = UZBEKISTAN_AUTO_MARKETS.find((m) => m.id === marketId);
  const telegramId = ctx.from?.id;

  if (market && telegramId) {
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.set(
          `tg:loc:${telegramId}`,
          JSON.stringify({ lat: market.lat, lng: market.lng }),
          'EX',
          86400 * 7
        );
      } catch {}
    }

    await ctx.answerCallbackQuery({ text: `${market.name} tanlandi!` });
    await ctx.reply(
      `🏢 <b>${market.name}</b> tanlandi!\n` +
        `📍 <i>${market.description} (${market.region})</i>\n\n` +
        `Endi qidirayotgan ehtiyot qismingiz nomini yozing (masalan: <i>Cobalt kolodka</i>), va bot aynan shu bozor hamda yaqin do‘konlardagi tovarlarni ko‘rsatadi:`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard()
          .webApp('🗺️ Bozor xaritasini ochish', `${APP_URL}/?region=${encodeURIComponent(market.region)}&view=map`)
          .row()
          .text('🔍 Qidirish', 'cmd_search'),
      }
    );
  } else {
    await ctx.answerCallbackQuery();
  }
});

bot.callbackQuery(/^brand:(.+)$/, async (ctx) => {
  const brandId = ctx.match[1];
  try {
    const brand = await prisma.carBrand.findUnique({
      where: { id: brandId },
      include: { models: true },
    });

    if (!brand) {
      await ctx.answerCallbackQuery({ text: 'Brend topilmadi' });
      return;
    }

    await ctx.answerCallbackQuery();
    const keyboard = new InlineKeyboard();
    for (let i = 0; i < brand.models.length; i += 2) {
      const m1 = brand.models[i];
      const m2 = brand.models[i + 1];
      keyboard.text(`🚗 ${m1.name}`, `model:${m1.id}`);
      if (m2) {
        keyboard.text(`🚗 ${m2.name}`, `model:${m2.id}`);
      }
      keyboard.row();
    }
    keyboard.webApp('🚀 Rusum bo‘yicha e‘lonlar', `${APP_URL}/?brand=${encodeURIComponent(brand.name)}`);

    await ctx.reply(
      `🚗 <b>${brand.name}</b> modellari:\n` +
        `Kerakli modelni tanlang yoki qidiruv orqali detal nomini yozing:`,
      {
        parse_mode: 'HTML',
        reply_markup: keyboard,
      }
    );
  } catch (err) {
    console.error('Error in brand callback query:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' });
  }
});

bot.callbackQuery(/^model:(.+)$/, async (ctx) => {
  const modelId = ctx.match[1];
  try {
    const carModel = await prisma.carModel.findUnique({
      where: { id: modelId },
      include: { brand: true },
    });

    if (!carModel) {
      await ctx.answerCallbackQuery({ text: 'Model topilmadi' });
      return;
    }

    await ctx.answerCallbackQuery();
    await executeInChatSearch(ctx, carModel.name);
  } catch (err) {
    console.error('Error in model callback query:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' });
  }
});

// 4. Callback query handler: "💰 Narx taklif qilish" inline button click (SELLER OFFER FLOW)
bot.callbackQuery(/^offer:(.+)$/, async (ctx) => {
  const requestId = ctx.match[1];
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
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

    const redis = getRedisClient();
    if (redis) {
      await redis.set(`tg:offer:${telegramId}`, requestId, 'EX', 600);
    }

    await ctx.answerCallbackQuery();
    await ctx.reply(
      `💬 <b>"${partRequest.partName}"</b> (${partRequest.carModel?.brand?.name || ''} ${
        partRequest.carModel?.name || ''
      }) uchun taklif qilmoqchi bo‘lgan narxingizni yozing:\n\n` +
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

  if (redis) {
    const throttleKey = `tg:throttle:offer:${telegramId}:${requestId}`;
    const isThrottled = await redis.get(throttleKey).catch(() => null);
    if (isThrottled) {
      await ctx.reply('⏳ Iltimos, biroz kuting. Ketma-ket tez taklif yuborishdan saqlaning (5 soniya).');
      return;
    }
    await redis.set(throttleKey, '1', 'EX', 5).catch(() => null);
  }

  let parsed;
  try {
    parsed = parseOfferPrice(rawText);
  } catch (err: any) {
    await ctx.reply(`⚠️ ${err.message}`);
    return;
  }

  try {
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

    const partRequest = await prisma.partRequest.findUnique({
      where: { id: requestId },
      include: { buyer: true, carModel: { include: { brand: true } } },
    });

    if (!partRequest || partRequest.status !== 'OPEN') {
      if (redis) await redis.del(`tg:offer:${telegramId}`);
      await ctx.reply('❌ Ushbu so‘rov yopilgan yoki qabul qilinmaydi.');
      return;
    }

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

    if (redis) {
      await redis.del(`tg:offer:${telegramId}`);
    }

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

// 5. Message text handler: handles seller offers, reply keyboard actions, or instant spare parts search
bot.on('message:text', async (ctx, next) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return next();

  const telegramId = ctx.from?.id;
  if (!telegramId) return next();

  // 5.1 Check if seller has an active offer prompt pending
  const redis = getRedisClient();
  let offerRequestId: string | null = null;
  if (redis) {
    try {
      offerRequestId = await redis.get(`tg:offer:${telegramId}`);
    } catch {}
  }

  if (offerRequestId) {
    await processBotOfferSubmission(ctx, telegramId, offerRequestId, text);
    return;
  }

  // 5.2 Handle 2x2 Reply Keyboard (plus legacy button compatibility)
  if (text === '🔍 Detal qidirish' || text === '🔍 Zapchast qidirish') {
    await ctx.reply(
      `🔍 <b>Ehtiyot qism qidiruvi:</b>\n\n` +
        `Qidirayotgan detal nomini, OEM kodini yoki avtomobil rusumini yozing.\n` +
        `<i>Masalan: Cobalt old amortizator, Gentra fara, 96473229...</i>`,
      { parse_mode: 'HTML' }
    );
    return;
  }

  if (text === '📝 So‘rov qoldirish') {
    await ctx.reply(
      `📝 <b>Sotuvchilarga so‘rov yuborish:</b>\n\n` +
        `Kerakli detal topilmadimi? Quyidagi tugma orqali barcha mos sotuvchilarga bir zumda so‘rov qoldiring:`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().webApp('📝 So‘rov formasini ochish', `${APP_URL}/requests?create=1`),
      }
    );
    return;
  }

  if (text === '📋 Avto ro‘yxat') {
    await ctx.reply(
      `📋 <b>Avto ro‘yxat (Saqlangan detallar):</b>\n\n` +
        `Tanlangan detallar, umumiy summa va usta uchun ulashish havolasini Mini App’da oching:`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard().webApp('📋 Avto ro‘yxatni ochish', `${APP_URL}/parts-list`),
      }
    );
    return;
  }

  if (text === '☎️ Yordam / Aloqa') {
    await ctx.reply(
      `🛠️ <b>AvtoPoisk Yordam Markazi</b>\n\n` +
        `• <b>Tezkor qidiruv:</b> Botga to‘g‘ridan-to‘g‘ri detal nomini yozing (masalan: <i>Cobalt fara</i>)\n` +
        `• <b>Sotuvchilarga so‘rov:</b> Topilmagan detalga narx takliflari olish uchun /requests\n` +
        `• <b>Mini App ochish:</b> /app komandasi yoki quyidagi tugma orqali\n` +
        `• <b>Operator bilan aloqa:</b> @avtopoisk_support`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard()
          .webApp('🚀 Mini App', APP_URL)
          .url('💬 Operatorga yozish', 'https://t.me/avtopoisk_support'),
      }
    );
    return;
  }

  if (text === '📍 Eng yaqin do‘konlar') {
    await ctx.reply(
      `📍 <b>Eng yaqin ehtiyot qismlar do‘konlarini aniqlash:</b>\n\n` +
        `Iltimos, pastdagi klaviaturadagi <b>"📍 Eng yaqin do‘konlar"</b> tugmasini bosing yoki joylashuvingizni yuboring.`,
      {
        parse_mode: 'HTML',
        reply_markup: getBazaarsInlineKeyboard(),
      }
    );
    return;
  }

  if (text === '🚗 Rusumlar bo‘yicha') {
    await sendBrandsKeyboard(ctx);
    return;
  }

  if (text === '🏪 Sotuvchilar uchun' || text === '🏪 Do‘kon ochish') {
    await sendSellerMenu(ctx);
    return;
  }

  if (text === 'ℹ️ Yordam va Aloqa' || text === 'ℹ️ Yordam') {
    await ctx.reply(
      `🛠️ <b>AvtoPoisk Yordam Markazi</b>\n\n` +
        `• <b>Qidiruv:</b> Botga to‘g‘ridan-to‘g‘ri detal nomini yozing\n` +
        `• <b>Eng yaqin do‘konlar:</b> "📍 Eng yaqin do‘konlar" tugmasini bosing\n` +
        `• <b>Mini App ochish:</b> /app komandasi orqali\n` +
        `• <b>Bog‘lanish:</b> @avtopoisk_support`,
      {
        parse_mode: 'HTML',
        reply_markup: new InlineKeyboard()
          .webApp('🚀 Mini App', APP_URL)
          .url('💬 Operatorga yozish', 'https://t.me/avtopoisk_support'),
      }
    );
    return;
  }

  // 5.3 Any other text is an INSTANT SPARE PART SEARCH QUERY!
  await executeInChatSearch(ctx, text);
});

// 6. Photo and media handler: processes offer photo if pending, or guides to Mini App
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
      `Ushbu ehtiyot qismini qidirish, e’lon berish yoki do‘konlarni xaritada ko‘rish uchun quyidagi tugma orqali AvtoPoisk Mini App-ni oching:`,
    {
      parse_mode: 'HTML',
      reply_markup: new InlineKeyboard()
        .webApp('🚀 AvtoPoisk Mini App-ni ochish', APP_URL)
        .row()
        .webApp('📝 Rasmli so‘rov qoldirish', `${APP_URL}/requests?create=1`),
    }
  );
});

// 7. Inline query handler: enables typing @AvtoPoiskBot <part> in any Telegram chat
bot.on('inline_query', async (ctx) => {
  const query = ctx.inlineQuery.query.trim();
  if (!query) {
    await ctx.answerInlineQuery([], { cache_time: 10 });
    return;
  }

  try {
    const results = await searchListingsForBot({ query, limit: 10 });
    const inlineResults = results.map((item, index) => {
      const { listing, storeLocation } = item;
      const priceNum = Number(listing.priceUzs);
      const priceUzs = Number.isFinite(priceNum) && priceNum > 0
        ? `${formatSpaceGroupedNumber(priceNum)} so'm`
        : 'Kelishiladi';
      const priceUsd = Number(listing.priceUsd);
      const sellerStore = listing.seller.storeName || listing.seller.name || 'Avto Do‘koni';

      let thumbUrl: string | undefined;
      if (listing.images && listing.images.length > 0 && typeof listing.images[0] === 'string') {
        const raw = listing.images[0];
        thumbUrl = raw.startsWith('http') ? raw : `${APP_URL}${raw}`;
      }

      return {
        type: 'article' as const,
        id: `${listing.id}-${index}`,
        title: `${listing.title} — ${priceUzs}`,
        description: `${sellerStore} | ${storeLocation}`,
        thumb_url: thumbUrl,
        input_message_content: {
          message_text:
            `🚗 <b>${escapeHtml(listing.title)}</b>\n` +
            `💰 <b>Narxi:</b> <b>${priceUzs}</b>${priceNum > 0 && priceUsd > 0 ? ` ($${priceUsd})` : ''}\n` +
            `🏪 <b>Do‘kon:</b> ${escapeHtml(sellerStore)}\n` +
            `📍 <b>Manzil:</b> ${escapeHtml(storeLocation)}\n` +
            (listing.seller.phone ? `📞 <b>Telefon:</b> <code>${escapeHtml(listing.seller.phone)}</code>\n` : '') +
            `\n🔗 <a href="${APP_URL}/listings/${listing.id}">AvtoPoisk Mini App-da ko‘rish</a>`,
          parse_mode: 'HTML' as const,
        },
        reply_markup: new InlineKeyboard()
          .webApp('🌐 Batafsil', `${APP_URL}/listings/${listing.id}`)
          .webApp('🚀 AvtoPoisk', APP_URL),
      };
    });

    await ctx.answerInlineQuery(inlineResults, { cache_time: 30 });
  } catch (inlineErr) {
    console.error('Error handling inline query:', inlineErr);
    await ctx.answerInlineQuery([], { cache_time: 5 });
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

bot.callbackQuery(/^stock:(?:(inc|dec):)?(\d{1,7})(?::([0-9a-z]{1,10}):([a-zA-Z0-9_-]{1,36}))?$/, async ctx => {
  if (ctx.chat?.type !== 'private') return ctx.answerCallbackQuery({ text: 'Shaxsiy chatdan foydalaning.' });
  const [, action, position, version, id] = ctx.match;
  const page = Number(position);
  const fromMenu = !ctx.callbackQuery.message?.text?.startsWith('📦 Mahsulot qoldig‘i');
  try {
    const changed = !action || (version && id && await adjustStock(ctx.from.id, id, version, action === 'inc' ? 1 : -1));
    const view = await inventoryPage(ctx.from.id, page, APP_URL);
    if (!view) return ctx.answerCallbackQuery({ text: 'Sotuvchi hisobi bilan /login orqali kiring.', show_alert: true });
    await ctx.answerCallbackQuery({
      text: changed ? (action ? 'Qoldiq saqlandi' : 'Qoldiq yangilandi') : 'O‘zgarish saqlanmadi. Joriy qoldiqni tekshiring.',
      show_alert: !changed,
    });
    if (fromMenu) await ctx.reply(view.text, { reply_markup: view.keyboard });
    else await ctx.editMessageText(view.text, { reply_markup: view.keyboard }).catch(error => {
      if (!String(error).includes('message is not modified')) throw error;
    });
  } catch (error) {
    console.error('[Telegram inventory]', error);
    await ctx.answerCallbackQuery({ text: 'Qoldiqni /seller orqali tekshiring.', show_alert: true }).catch(() => {});
  }
});

// 7. Weekly seller availability check callbacks (`[✅ Ha, aktiv]` / `[🔴 Sotildi]`)
bot.callbackQuery(/^listing_ack:([^:]+)(?::([a-z0-9]+))?$/, async (ctx) => {
  const listingId = ctx.match[1];
  const telegramId = ctx.from?.id;
  if (!telegramId || ctx.chat?.type !== 'private' || !ctx.match[2]) {
    return ctx.answerCallbackQuery({ text: 'Qoldiqni /seller orqali tekshiring.', show_alert: true });
  }

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: { seller: { select: { id: true, telegramId: true } } },
    });

    if (!listing || listing.seller.telegramId !== BigInt(telegramId)) {
      await ctx.answerCallbackQuery({ text: 'E’lon topilmadi yoki sizga tegishli emas', show_alert: true });
      return;
    }

    const now = new Date();
    const updated = await prisma.listing.updateMany({
      where: {
        id: listing.id, status: 'ACTIVE', updatedAt: new Date(parseInt(ctx.match[2], 36)),
        seller: { telegramId: BigInt(telegramId), role: { in: ['SELLER', 'ADMIN'] } },
      },
      data: { updatedAt: now },
    });
    if (!updated.count) {
      await ctx.answerCallbackQuery({ text: 'E’lon o‘zgargan. Qoldiqni sotuvchi kabinetida tekshiring.', show_alert: true });
      return;
    }
    await prisma.user.update({ where: { id: listing.seller.id }, data: { updatedAt: now } });

    await ctx.answerCallbackQuery({ text: '✅ E’lon faol deb tasdiqlandi!' });
    await ctx.editMessageText(
      `✅ <b>Tasdiqlandi!</b>\n\n` +
        `🔧 <b>${escapeHtml(listing.title)}</b> — faol e’lon sifatida yangilandi. Xaridorlarga bugun yangilangan deb ko‘rinadi.`,
      { parse_mode: 'HTML' }
    ).catch(() => {});
  } catch (err) {
    console.error('Error handling listing_ack callback:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' }).catch(() => {});
  }
});

bot.callbackQuery(/^listing_sold:([^:]+)(?::([a-z0-9]+))?$/, async (ctx) => {
  const listingId = ctx.match[1];
  const telegramId = ctx.from?.id;
  if (!telegramId || ctx.chat?.type !== 'private' || !ctx.match[2]) {
    return ctx.answerCallbackQuery({ text: 'Qoldiqni /seller orqali tekshiring.', show_alert: true });
  }

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: { seller: { select: { id: true, telegramId: true } } },
    });

    if (!listing || listing.seller.telegramId !== BigInt(telegramId)) {
      await ctx.answerCallbackQuery({ text: 'E’lon topilmadi yoki sizga tegishli emas', show_alert: true });
      return;
    }

    const updated = await prisma.listing.updateMany({
      where: {
        id: listing.id, status: 'ACTIVE', updatedAt: new Date(parseInt(ctx.match[2], 36)),
        seller: { telegramId: BigInt(telegramId), role: { in: ['SELLER', 'ADMIN'] } },
      },
      data: { status: 'SOLD', quantity: 0, updatedAt: new Date() },
    });
    if (!updated.count) {
      await ctx.answerCallbackQuery({ text: 'E’lon o‘zgargan. Qoldiqni sotuvchi kabinetida tekshiring.', show_alert: true });
      return;
    }
    await Promise.all([
      prisma.user.update({
        where: { id: listing.seller.id },
        data: { updatedAt: new Date() },
      }),
      removeListingFromIndex(listing.id),
    ]);

    await ctx.answerCallbackQuery({ text: '🔴 E’lon sotilgan deb belgilandi' });
    await ctx.editMessageText(
      `🔴 <b>Sotildi deb belgilandi</b>\n\n` +
        `🔧 <b>${escapeHtml(listing.title)}</b> katalogdan yashirildi. Rahmat!`,
      { parse_mode: 'HTML' }
    ).catch(() => {});
  } catch (err) {
    console.error('Error handling listing_sold callback:', err);
    await ctx.answerCallbackQuery({ text: 'Xatolik yuz berdi' }).catch(() => {});
  }
});

// 8. Phone reveal / native Telegram contact card callback (`call:<listingId>`)
bot.callbackQuery(/^call:(.+)$/, async (ctx) => {
  const listingId = ctx.match[1];
  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      include: { seller: { select: { phone: true, storeName: true, name: true } } },
    });

    const phone = listing?.seller?.phone;
    if (!listing || !phone) {
      await ctx.answerCallbackQuery({ text: 'Sotuvchi telefon raqami topilmadi', show_alert: true });
      return;
    }

    await ctx.answerCallbackQuery({ text: `📞 ${phone}` });
    const storeName = listing.seller.storeName || listing.seller.name || 'AvtoPoisk Sotuvchisi';
    await ctx.replyWithContact(phone, storeName).catch(async () => {
      await ctx.reply(`📞 <b>${escapeHtml(storeName)}:</b> <code>${escapeHtml(phone)}</code>`, {
        parse_mode: 'HTML',
      });
    });
  } catch (err) {
    console.error('Error handling call callback:', err);
    await ctx.answerCallbackQuery({ text: 'Telefon raqamini olishda xatolik' }).catch(() => {});
  }
});

export async function sendSellerListingFreshnessPrompt(params: {
  sellerTelegramId: string;
  listingId: string;
  title: string;
  priceUzs: number;
  quantity: number | null;
  updatedAt: Date;
}): Promise<boolean> {
  if (!isBotConfigured) {
    console.log('[BOT DISABLED] Skipping freshness reminder for listing', params.listingId);
    return false;
  }

  try {
    const key = params.listingId + ':' + params.updatedAt.getTime().toString(36);
    const keyboard = new InlineKeyboard()
      .text('✅ Sotuvda', `listing_ack:${key}`)
      .text('🔴 Hammasi tugadi', `listing_sold:${key}`)
      .row()
      .webApp('📱 E’lonlarni boshqarish', `${APP_URL}/seller/listings`);

    const priceLine = params.priceUzs > 0
      ? `${formatSpaceGroupedNumber(params.priceUzs)} so‘m`
      : 'Kelishiladi';

    const text =
      `📦 <b>E’lon dolzarbligini tekshirish</b>\n\n` +
      `🔧 <b>${escapeHtml(params.title)}</b>\n` +
      `Qoldiq · ${params.quantity === null ? 'Belgilanmagan' : params.quantity + ' dona'}\n` +
      `💰 <b>Narxi:</b> ${priceLine}\n\n` +
      `<i>Ushbu ehtiyot qism hali ham sotuvda bormi? Bir tugma bilan tasdiqlang:</i>`;

    await bot.api.sendMessage(params.sellerTelegramId, text, {
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
    return true;
  } catch (error: any) {
    if (error?.error_code === 403) {
      await prisma.user.updateMany({
        where: { telegramId: BigInt(params.sellerTelegramId) },
        data: { telegramId: null },
      }).catch(() => {});
    } else {
      console.error(`Failed to send freshness reminder to ${params.sellerTelegramId}:`, error);
    }
    return false;
  }
}
