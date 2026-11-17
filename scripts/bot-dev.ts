import { bot, isBotConfigured } from '../src/lib/telegram-bot';

async function startDevBot() {
  if (!isBotConfigured) {
    console.error('❌ TELEGRAM_BOT_TOKEN muhit o‘zgaruvchisi topilmadi (.env faylini tekshiring)!');
    process.exit(1);
  }

  console.log('🤖 Long polling boshlashdan oldin webhook tozalanmoqda (deleteWebhook)...');
  try {
    await bot.api.deleteWebhook({ drop_pending_updates: true });
    console.log('✅ Webhook muvaffaqiyatli o‘chirildi.');
  } catch (err: any) {
    console.warn('⚠️ Webhookni o‘chirishda ogohlantirish:', err.message);
  }

  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://avtopoisk.uz';
  try {
    await bot.api.setChatMenuButton({
      menu_button: {
        type: 'web_app',
        text: '🚀 AvtoPoisk',
        web_app: { url: APP_URL },
      },
    });
    console.log(`✅ Telegram bot menyu tugmasi o‘rnatildi: 🚀 AvtoPoisk (${APP_URL})`);

    await bot.api.setMyCommands([
      { command: 'start', description: 'AvtoPoisk ekotizimini ishga tushirish' },
      { command: 'app', description: 'Mini App-ni to‘liq ekranda ochish' },
      { command: 'search', description: 'Ehtiyot qismlarni qidirish' },
      { command: 'help', description: 'Yordam va qo‘llab-quvvatlash' },
    ]);
    console.log('✅ Telegram bot komandalar ro‘yxati muvaffaqiyatli yangilandi.');
  } catch (err: any) {
    console.warn('⚠️ Bot sozlamalarini yangilashda ogohlantirish:', err.message);
  }

  console.log('🚀 AvtoPoisk grammY Bot (dev long polling) ishga tushmoqda...');

  bot.start({
    onStart: (botInfo) => {
      console.log(`\n======================================================`);
      console.log(`🎉 Bot muvaffaqiyatli ulandi: @${botInfo.username}`);
      console.log(`📡 Rejim: Long Polling (Development)`);
      console.log(`======================================================\n`);
    },
  });
}

startDevBot().catch((err) => {
  console.error('Botni ishga tushirishda xatolik:', err);
  process.exit(1);
});
