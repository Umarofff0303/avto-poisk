# AvtoPoisk Telegram Bot & Mini App O‘rnatish Qo‘llanmasi

Ushbu yo‘riqnoma orqali AvtoPoisk tizimining Telegram Bot va Telegram Mini App (TMA) qismlarini to‘liq sozlash mumkin.

---

## 1. Telegram Bot yaratish (BotFather)
1. Telegram'da [@BotFather](https://t.me/BotFather) botini oching.
2. `/newbot` buyrug‘ini yuboring.
3. Bot uchun nom kiriting (masalan: `AvtoPoisk Uzbekistan`).
4. Bot uchun username kiriting (masalan: `avtopoisk_dev_bot`).
5. BotFather bergan **HTTP API Token**ni nusxalang va loyihadagi `.env` fayliga yozing:
   ```env
   TELEGRAM_BOT_TOKEN="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
   TELEGRAM_BOT_USERNAME="avtopoisk_dev_bot"
   ```

---

## 2. Dev Muhitda HTTPS va Tunnel (Cloudflared yoki Ngrok)
Telegram Mini App va Webhook ishlashi uchun **HTTPS majburiy**.

### Variant A: Cloudflared Tunnel (Tavsiya etiladi, bepul):
```bash
# cloudflared o‘rnatilgan bo‘lsa:
cloudflared tunnel --url http://localhost:3000
```
Chiqqan HTTPS manzilini (masalan: `https://your-tunnel.trycloudflare.com`) `.env` ga yozing:
```env
NEXT_PUBLIC_APP_URL="https://your-tunnel.trycloudflare.com"
```

### Variant B: Ngrok:
```bash
ngrok http 3000
```

---

## 3. Mini App (TMA) sozlash
1. BotFather'ga `/newapp` buyrug‘ini yuboring.
2. Botingizni tanlang.
3. Ilova sarlavhasi (Title): `AvtoPoisk`
4. Tavsif (Description): `Avto ehtiyot qismlari bozori`
5. 640x360 rasm yuklang (yoki ixtiyoriy rasm).
6. **Web App URL:** Tunnel orqali olingan HTTPS manzilingizni kiriting:
   `https://your-tunnel.trycloudflare.com`
7. Short name kiriting (masalan: `app`).
   Natijada bot havolasi: `https://t.me/avtopoisk_dev_bot/app`

---

## 4. Bot Menyu Tugmasini sozlash (Menu Button)
Foydalanuvchi bot chatiga kirganda chap pastki burchakda "Ilovani ochish" tugmasi chiqishi uchun:
1. BotFather'da `/mybots` → Botingizni tanlang.
2. **Bot Settings** → **Menu Button** → **Configure menu button**.
3. Mini App URL'ini kiriting (`https://your-tunnel.trycloudflare.com`).
4. Tugma matnini kiriting: `🚀 Ilovani ochish`

---

## 5. Botni Ishga Tushirish

### A. Development (Long Polling):
Dev muhitda webhook talab qilinmaydi. Avvalgi webhookni tozalab long polling boshlaydigan skript:
```bash
npm run bot:dev
```
Terminalda:
```
🤖 Deleting any active webhook before starting dev long polling...
✅ Webhook muvaffaqiyatli o‘chirildi.
🎉 Bot muvaffaqiyatli ulandi: @avtopoisk_dev_bot
📡 Rejim: Long Polling (Development)
```

### B. Production (Webhook):
Production serverda HTTPS domeningizga webhook ulanadi:
```bash
npm run bot:webhook
```
Webhook so‘rovlari `src/app/api/telegram/webhook/route.ts` orqali `X-Telegram-Bot-Api-Secret-Token` sarlavhasi bilan xavfsiz qabul qilinadi.

---

## 6. Sayt akkauntini botga ulash
Admin yoki sotuvchi botda ham aynan saytdagi akkaunti va roli bilan ishlashi uchun:
1. Saytda shu admin yoki sotuvchi akkaunti bilan kiring.
2. **Profil → Telegramni ulash** tugmasini bosing.
3. **Telegram botni ochish** havolasini 10 daqiqa ichida bosing. Havola bir marta ishlaydi.
4. Botda `/start` yuboring. Admin uchun Admin paneli, sotuvchi uchun kabinet va mijoz so‘rovlari chiqadi.

`/admin` admin rolini, `/seller` sotuvchi rolini tekshiradi. Agar Telegram boshqa akkauntga ulangan bo‘lsa, avval botda `/unlink` yuboring, so‘ng kerakli sayt akkauntidan yangi havola yarating. Sayt paroli botga kiritilmaydi.

---

## 7. Real Oqim Sinovi (E2E Test)
1. Telegram'da botingizga kiring va `/start` bosing.
2. "🚀 AvtoPoisk Mini App-ni ochish" tugmasini bosing.
3. Mini App ichida avtomatik login amalga oshadi (`initData` orqali).
4. Web orqali biror qismga so‘rov qoldiring (`PartRequest`).
5. Botingizga zudlik bilan so‘rov xabari va **💰 Narx taklif qilish** inline tugmasi keladi.
6. Tugmani bosib narx yozing (masalan: `250000` yoki `20$`).
7. Taklif qabul qilinadi va veb-sahifadagi xaridor ekranida real vaqtda (SSE orqali) paydo bo‘ladi!
