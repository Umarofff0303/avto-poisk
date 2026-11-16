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
