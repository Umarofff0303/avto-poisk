# 📘 AvtoPoisk (АвтоПоиск / Avto Qidiruv) — Loyiha Qo‘llanmasi va Manbasi

> **Hujjat maqsadi:** Ushbu qo‘llanma loyihaning to‘liq mohiyati, biznes mantig‘i, texnologik arxitekturasi, bajarilgan ishlar holati va dasturni ishlatish bo‘yicha to‘liq yo‘riqnomani o‘z ichiga oladi.

---

## 📑 Mundarija
1. [Loyiha Pasporti va Biznes Modeli](#1-loyiha-pasporti-va-biznes-modeli)
2. [6 Ta O‘zgarmas Arxitektura Qoidasi](#2-6-ta-ozgarmas-arxitektura-qoidasi)
3. [Texnologik Stack](#3-texnologik-stack)
4. [Loyiha Holati va Bajarilgan Ishlar Hisoboti](#4-loyiha-holati-va-bajarilgan-ishlar-hisoboti)
5. [Fayllar va Papkalar Strukturasi](#5-fayllar-va-papkalar-strukturasi)
6. [Loyihani Ishga Tushirish Qo‘llanmasi](#6-loyihani-ishga-tushirish-qollanmasi)
7. [Kelgusi Rejalar va Production Bosqichi](#7-kelgusi-rejalar-va-production-bosqichi)

---

## 1. Loyiha Pasporti va Biznes Modeli

- **Loyiha nomi:** AvtoPoisk (АвтоПоиск / Avto Qidiruv)
- **Mintaqa:** O‘zbekiston (Toshkent, Sergeli, Farhod bozorlari va barcha viloyatlar)
- **Asosiy muammo:** 
  1. O‘zbekiston avtomobil ehtiyot qismlari bozori haddan tashqari tarqoq va asosan jismoniy bozorlarga (Sergeli, Farhod) bog‘langan.
  2. Qismlar nomlari 4 xil tilda/alifboda qidiriladi: o‘zbek lotin (*"tormoz kolodkasi"*), o‘zbek kirill (*"тормоз колодкаси"*), ruscha (*"колодки"*), xalqona jargon (*"nakladka"*, *"stoyka"*, *"bufer"*).
  3. Aksariyat do‘kondor va ustalarda yuridik shaxs (MCHJ) yo‘q, shu sababli Payme Business/Click Merchant kabi rasmiy bank shlyuzlarini ulay olishmaydi.
  4. SMS orqali tasdiqlash (OTP) xizmatlari qimmat, bu esa startap xarajatlarini oshirib yuboradi.
- **Yechim (Gibrid Platforma):**
  - **Veb-ilova (Web App):** Kompyuter va mobil brauzerlar uchun qulay portal.
  - **Telegram Mini App (TMA):** Telegram ichida ochiluvchi, haptic feedback va native tajribaga ega ilova.
  - **Telegram Bot (`@avtopoisk_bot`):** Xaridor yangi qism so‘raganda mos brend sotuvchilariga xabar beruvchi va taklif yuborish imkonini beruvchi bot.
  - **Super Admin Paneli (`/admin`):** Valyuta kursi, e'lonlar narxi va Humo/Uzcard to‘lov cheklarini tasdiqlash markazi.

---

## 2. 6 Ta O‘zgarmas Arxitektura Qoidasi

| # | Qoida | Izoh va Amalga Oshirilishi |
|---|---|---|
| **1** | **ZERO SMS (SMS OTP umuman yo‘q)** | Pullik SMS provayderlari mutlaqo yo‘q. Web uchun: **Google OAuth** va **Email OTP** (Nodemailer, bepul). TMA uchun esa: Telegramning kriptografik **`initData` HMAC-SHA256** tekshiruvi. |
| **2** | **Dual Currency Engine (Ikki valyutali tizim)** | Barcha e'lonlar bazada ham `priceUsd`, ham `priceUzs` qiymatini saqlaydi. O‘zbekiston Markaziy Banki (CBU) API'sidan jonli kurs olinadi yoki Admin qo‘lda o‘rnatadi. Yuqoridagi `[UZS \| USD]` tugmasi orqali narxlar zero-reload bilan almashadi. |
| **3** | **Manual Wallet Top-Up (MCHJ talab qilinmaydi)** | Sotuvchilar adminning Humo/Uzcard kartasiga pul o‘tkazib, chek skrinshotini yuklaydi (`TopUpRequest`). Admin `/admin` da bitta bosish bilan chekni tasdiqlaydi va balans atomik oshadi. |
| **4** | **Dinamik Monetizatsiya** | `/admin` dan boshqariladi: `freeListingLimit` (masalan, dastlabki 20 ta e'lon bepul), so‘ng `chargeMode`: `FREE`, `FIXED_FEE` (5 000 so‘m) yoki `PERCENTAGE` (detal narxidan 2%). |
| **5** | **Smart CSV/Excel Import & Gemini AI** | Nomi yoki narxi yo‘q qatorlar tashlab yuboriladi (tokenlar tejaladi). To‘g‘ri qatorlar 50 tadan partiyaga bo‘linib, **Google Gemini 2.5 Flash** ga yuboriladi va mashina rusumi, OEM kodi, holati avtomatik ajratiladi. |
| **6** | **Real-Time Hybrid So‘rovlar (PartRequest)** | Xaridor detal topa olmasa, so‘rov qoldiradi. Tizim shu mashina brendiga mos barcha sotuvchilarga Telegram bot orqali xabar yuboradi (*"💰 Narx taklif qilish"*). Xaridor ekranida **SSE (Server-Sent Events)** orqali jonli ko‘rinadi. |

---

## 3. Texnologik Stack

- **Frontend & Fullstack:** Next.js 15 (App Router, React 19, TypeScript, Standalone output)
- **Styling:** TailwindCSS + Shadcn/UI primitives + Lucide Icons
- **Database & ORM:** PostgreSQL 16 + Prisma ORM (20+ modellar)
- **Qidiruv Tizimi:** Meilisearch (25 klasterli ko‘p tilli sinonimlar lug‘ati, <30ms javob)
- **Real-Time:** Redis Pub/Sub + Server-Sent Events (SSE)
- **Telegram:** `grammy` (Bot) + `@twa-dev/sdk` (Mini App)
- **Sun'iy Intellekt:** `@google/generative-ai` (`gemini-2.5-flash`)
- **Media:** `browser-image-compression` (brauzerda WebP formatga <150KB qilib siqish)
- **Testlash:** Vitest (8 ta test to‘plami, 40 ta test)
- **Konteynerlar:** Docker, Docker Compose, Nginx

---

## 4. Loyiha Holati va Bajarilgan Ishlar Hisoboti

Dastlab chala va boshlang‘ich nuqtada to‘xtab qolgan barcha bo‘g‘inlar to‘liq bartaraf etildi:

| # | Vazifa | Oldingi Holat | Hozirgi Holat |
|---|---|---|---|
| **1** | **Git Versiyalar Nazorati** | `.git` ombori mavjud emas edi | Git ishga tushirildi, `.gitignore` sozlandi, barcha o‘zgarishlar commit qilindi (`main` branch). |
| **2** | **Ma'lumotlar Bazasi va Kesh** | Konteynerlar va migratsiya yo‘q edi | Docker orqali Postgres 16, Redis 7 va Meilisearch ishga tushirildi. Prisma migratsiyasi (`20261116110708_init`) o‘tkazildi. |
| **3** | **Baza Dastlabki Ma'lumotlari (Seed)** | Baza bo‘sh edi | `npm run seed` orqali O‘zbekiston avtomobillari (Chevrolet, Daewoo, Hyundai, Kia), Super Admin va namunaviy sotuvchi yuklandi. |
| **4** | **Avtorizatsiya Sahifasi (`/login`)** | Sahifa yo‘q edi (404 xatolik) | Google OAuth, Email OTP va Telegram WebApp avto-aniqlovchi `/login` sahifasi to‘liq yaratildi. |
| **5** | **TMA Avto-Logini** | Faqat backend API bor edi | `AuthProvider.tsx` da `TelegramAuthBridge` ulandi: Telegram ichida ochilganda foydalanuvchi bir zumda avtomatik kiradi. |
| **6** | **Yetishmayotgan API (`billing-status`)** | API yo‘q edi, e'lon berish buzilgan edi | `/api/seller/billing-status/route.ts` yaratildi, sotuvchi balansi va e'lon limiti muammosiz ishlaydi. |
| **7** | **CSV/Excel Import UI** | Faqat API bor edi, UI yo‘q edi | `/seller/import` sahifasi yaratildi (drag & drop, ustunlar bo‘yicha qo‘llanma, tahlil hisoboti). |
| **8** | **E'lon Tafsilotlari Sahifasi (`/listings/[id]`)** | Sahifa yo‘q edi | `/listings/[id]` to‘liq sahifasi va `/api/listings/[id]` API yaratildi. Galereya, mos mashinalar, sotuvchi ma'lumotlari mavjud. |
| **9** | **Yuqori Panel (Navbar) Foydalanuvchi Holati** | Kirish/Chiqish tugmalari yo‘q edi | `UserNav` komponenti qo‘shildi: Foydalanuvchi roli, balansi, "Chiqish" va "Kirish" tugmalari joylashtirildi. |
| **10** | **Qidiruv va So‘rov Ulanishi** | `alert()` yozib qo‘yilgan edi | Bosh sahifadagi qidiruv natija topmaganda ochiluvchi `PartRequestModal` to‘liq ulandi. |
| **11** | **Komponentlar Tozalanishi** | Papkalarda bir xil nusxalar ko‘payib ketgan edi | Asosiy komponentlar modulli papkalarga biriktirilib, ildiz fayllar toza re-exportga keltirildi. |
| **12** | **Testlar va Build** | - | **40/40 Vitest testlari** va `npm run build` 100% muvaffaqiyatli yakunlandi. |

---

## 5. Fayllar va Papkalar Strukturasi

```
Avto Poisk/
├── .env                       # Muhit sozlamalari (Postgres, Redis, Meilisearch, Telegram)
├── docker-compose.yml         # Lokal xizmatlar (Postgres:5432, Redis:6379, Meilisearch:7700)
├── docker-compose.prod.yml    # Production xizmatlar (App, DB, Redis, Meili, Nginx)
├── Dockerfile                 # Standalone production Dockerfile
├── package.json               # Kutubxonalar va skriptlar
├── prisma/
│   ├── migrations/            # SQL migratsiyalar tarixi
│   ├── schema.prisma          # PostgreSQL ma'lumotlar sxemasi
│   └── seed.ts                # O‘zbekiston mashina modellari va admin seed
├── src/
│   ├── app/
│   │   ├── page.tsx           # Bosh sahifa (Xaridor qidiruvi + PartRequestModal)
│   │   ├── layout.tsx         # Root layout (Navbar, CurrencyToggle, UserNav)
│   │   ├── login/page.tsx     # Google OAuth & Email OTP kirish sahifasi
│   │   ├── admin/page.tsx     # Super Admin boshqaruv paneli
│   │   ├── listings/[id]/     # E'lon tafsilotlari (rasmlar, sotuvchi, telefon)
│   │   ├── seller/
│   │   │   ├── import/        # Excel / CSV ommaviy AI yuklash sahifasi
│   │   │   ├── listings/new/  # Yangi e'lon qo‘shish sahifasi
│   │   │   └── wallet/        # Hamyon va to‘lov chekini yuklash sahifasi
│   │   ├── requests/[id]/     # Detal so‘rovi va jonli narx takliflari
│   │   └── api/               # 20 dan ortiq to‘liq backend API yo‘nalishlari
│   ├── components/            # UI komponentlar (CarSelector, PriceDisplay, UserNav...)
│   ├── context/
│   │   └── CurrencyContext.tsx# Jonli UZS/USD almashinuv konteksti
│   └── lib/                   # Biznes mantiq (auth, currency, meili, bot, sse)
└── tests/                     # 8 ta to‘plam, 40 ta avtomatlashtirilgan Vitest testlari
```

---

## 6. Loyihani Ishga Tushirish Qo‘llanmasi

Lokal kompyuteringizda loyihani ishga tushirish uchun quyidagi buyruqlarni berishingiz kifoya:

### 1-qadam: Yordamchi xizmatlarni (Docker) yoqish
```bash
cd "/home/umarov-baxtiyor/Avto Poisk"
docker compose up -d
```
> Ushbu buyruq PostgreSQL (5432), Redis (6379) va Meilisearch (7700) xizmatlarini orqa fonda yoqadi.

### 2-qadam: Baza migratsiyasi va Seed (agar yangi bo‘lsa)
```bash
npm run prisma:migrate
npm run seed
```

### 3-qadam: Next.js dasturini ishga tushirish
```bash
npm run dev
```
Brauzeringizda quyidagi manzilni oching:  
👉 **`http://localhost:3000`**

### Dastur hisoblari (Seed orqali yaratilgan):
- **Super Admin:** `admin@avtopoisk.uz` (Rol: ADMIN, Balans: 1 000 000 so‘m)
- **Namunaviy Sotuvchi:** `seller@avtopoisk.uz` (Rol: SELLER, Balans: 500 000 so‘m)

---

## 7. Kelgusi Rejalar va Production Bosqichi

Hozirgi kunda loyiha to‘liq ishchi MVP holatiga yetkazildi. Uni ommaga (Production) chiqarish uchun quyidagilar qoladi:
1. **Telegram Bot Token kiritish:** `@BotFather` orqali yangi bot ochib, uning tokenini `.env` dagi `TELEGRAM_BOT_TOKEN` parametriga yozish.
2. **Google AI Studio API Key:** CSV import Gemini orqali yanada aqlliroq ishlashi uchun `GEMINI_API_KEY` ni to‘ldirish (agar kiritilmasa, tizim avtomatik zaxira regex normalizatoridan foydalanadi).
3. **VPS Serverga Deploy:** Real domen va server olinganda `docker compose -f docker-compose.prod.yml up -d --build` orqali Nginx va SSL sertifikati bilan bir zumda jonli rejimga o‘tkazish.
