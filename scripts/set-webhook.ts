import { bot, isBotConfigured } from '../src/lib/telegram-bot';

async function setWebhook() {
  if (!isBotConfigured) {
    console.error('❌ TELEGRAM_BOT_TOKEN muhit o‘zgaruvchisi topilmadi!');
    process.exit(1);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
  if (!appUrl) {
    console.error('❌ Webhook o‘rnatish uchun NEXT_PUBLIC_APP_URL (masalan: https://avtopoisk.uz) kerak!');
    process.exit(1);
  }

  const webhookUrl = `${appUrl.replace(/\/$/, '')}/api/telegram/webhook`;
  const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET;

  console.log(`📡 Webhook o‘rnatilmoqda: ${webhookUrl}`);
  await bot.api.setWebhook(webhookUrl, {
    secret_token: secretToken,
    drop_pending_updates: false,
  });

  const info = await bot.api.getWebhookInfo();
  console.log('✅ Webhook muvaffaqiyatli o‘rnatildi!');
  console.log('Holat ma’lumotlari:', info);
}

setWebhook().catch((err) => {
  console.error('Webhook o‘rnatishda xatolik:', err);
  process.exit(1);
});
