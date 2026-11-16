# 📋 AVTOPOISK — LOYIHA BO‘YICHA TO‘LIQ UMUMIY HISOBOT

**Loyiha nomi:** AvtoPoisk (АвтоПоиск / Avto Qidiruv)  
**Tizim turi:** O‘zbekiston avtomobil ehtiyot qismlari bozori uchun gibrid ekotizim (Web App, Telegram Mini App, Telegram Bot, Super Admin Panel)  
**Holati:** Barcha asosiy arxitektura qoidalari, API yo‘nalishlari, foydalanuvchi interfeyslari va testlar to‘liq amalga oshirildi (`npm run build` va `40/40 testlar` muvaffaqiyatli).  
**Hujjat sanasi:** 2026-yil noyabr  

---

## 1. Loyihaning Maqsadi va Umumiy Tushuncha

AvtoPoisk — O‘zbekiston avtomobil ehtiyot qismlari bozoridagi tarqoqlikni bartaraf etuvchi zamonaviy platforma. U Sergeli, Farhod va viloyatlardagi ehtiyot qismlari do‘konlari, ustalar hamda xaridorlarni yagona raqamli tizimda birlashtiradi.

Tizim uch xil asosiy sirt (surface) orqali ishlaydi:
1. **Responsive Web App:** Kompyuter va mobil brauzerlar uchun qulay veb-sayt.
2. **Telegram Mini App (TMA):** Telegram ichida ochiluvchi mobil ilova (100dvh to‘liq ekran, haptic feedback, native tugmalar).
3. **Telegram Bot (grammY):** Xaridor yangi qism so‘raganda mos sotuvchilarga bir zumda xabar beruvchi va taklif yuborish tugmasiga ega bo‘lgan bot.
4. **Super Admin Panel (`/admin`):** Kurslarni yangilash, monetizatsiyani boshqarish va to‘lov cheklarini tasdiqlash markazi.

---

## 2. Qat'iy Texnologik Stack

- **Frontend & Backend Framework:** Next.js 15 (App Router, React 19, TypeScript, Server Actions + Route Handlers, Standalone Build).
- **Dizayn va Stil:** TailwindCSS + Shadcn/UI andozalari + Lucide Icons (TMA uchun mobil-markazli dizayn).
- **Ma'lumotlar bazasi va ORM:** PostgreSQL 16 + Prisma ORM (20 dan ortiq modellar, to‘liq munosabatlar va indekslar).
- **Qidiruv Tizimi:** Meilisearch (25 klasterli ko‘p tilli sinonimlar lug‘ati, <30ms qidiruv tezligi).
- **Real-Vaqt va Navbat:** Redis Pub/Sub + Server-Sent Events (SSE) — Nginx buffering'ni chetlab o‘tuvchi arxitektura.
- **Telegram Integratsiyasi:** `grammy` (Bot freymvorki) + `@twa-dev/sdk` (Mini App mijozi).
- **Sun'iy Intellekt:** Google Gemini 2.5 Flash (`@google/generative-ai`) — 50 qatordan partiyalab CSV/Excel fayllarini normallashtirish.
- **Media Siqish:** `browser-image-compression` — rasmlarni yuklashdan oldin brauzerning o‘zida WebP formatiga (<150KB) siqish + AWS S3 / lokal xotira fallback.
- **Testlash Freymvorki:** Vitest (8 ta test to‘plami, 40 ta avtomatlashtirilgan test).

---

## 3. 6 Ta Qat'iy Arxitektura Qoidasining Amalga Oshirilishi

### 1-Qoida: Mutlaq ZERO SMS (Pullik SMS OTP Yo‘q)
- **Nega:** O‘zbekistonda har bir SMS narxi qimmat bo‘lib, ommaviy platformaning iqtisodiy rentabelligini tushiradi.
- **Amalga oshirilishi:**
  - **Veb uchun:** Auth.js (NextAuth v5) orqali Google OAuth va Nodemailer orqali 6 xonali Email OTP (`/api/auth/send-otp`). Local rivojlantirishda kodlar to‘g‘ridan-to‘g‘ri konsolda chiqadi (xarajatsiz testlash).
  - **Telegram Mini App uchun:** [telegram-auth.ts](file:///home/umarov-baxtiyor/Avto%20Poisk/src/lib/telegram-auth.ts) orqali kriptografik `initData` HMAC-SHA256 tekshiruvi. Token va ma'lumotlar buzilmaganligi va 24 soatdan oshmaganligi tekshiriladi.
- **Tekshiruv dalili:** `tests/zero-sms-audit.test.ts` barcha fayllarni skaner qilib, Twilio, Eskiz, PlayMobile kabi SMS kutubxonalar umuman yo‘qligini tasdiqladi.

### 2-Qoida: Dual Currency Engine (Ikki Valyutali Tizim)
- **Nega:** O‘zbekistonda ehtiyot qismlar ko‘pincha AQSH dollarida keltiriladi, lekin hisob-kitob so‘mda bo‘ladi.
- **Amalga oshirilishi:**
  - Barcha e'lonlar bazada ham `priceUsd`, ham `priceUzs` qiymatini bir vaqtda saqlaydi.
  - O‘zbekiston Markaziy Banki (CBU) rasmiy API'sidan (`https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/`) jonli kurs olinadi (`/api/currency/sync`).
  - Agar admin xohlasa, `/admin` panelidan kursni o‘zi qo‘lda belgilab qo‘yishi mumkin (`manualOverride`).
  - [CurrencyContext.tsx](file:///home/umarov-baxtiyor/Avto%20Poisk/src/context/CurrencyContext.tsx) orqali foydalanuvchi yuqori paneldagi `[UZS | USD]` tugmasini bosganda sahifa yangilanmasdan (zero reload) barcha narxlar darhol yangi valyutada ko‘rsatiladi.

### 3-Qoida: Manual Wallet Top-Up (MCHJ/LLC talab qilinmaydi)
- **Nega:** Kichik do‘kondor va bozor sotuvchilarida ko‘pincha yuridik shaxs (MCHJ) bo‘lmaydi, shuning uchun rasmiy bank merchantlari (Payme Business/Click Corporate) ularga to‘g‘ri kelmaydi.
- **Amalga oshirilishi:**
  - Sotuvchi shaxsiy hamyon sahifasida (`/seller/wallet`) adminning Humo/Uzcard karta raqamini ko‘radi, pul o‘tkazadi va to‘lov cheki skrinshotini yuklaydi (`/api/wallet/topup`).
  - So‘rov `TopUpRequest` jadvalida `PENDING` holatida saqlanadi.
  - Admin `/admin` panelida chekni ko‘rib, "Tasdiqlash" tugmasini bosadi. Tizim atomik tranzaksiya (`prisma.$transaction`) orqali sotuvchining balansi (`walletBalance`)ni oshiradi.
  - Sotuvchiga bir zumda SSE va Telegram orqali "Hisobingiz to‘ldirildi!" xabari boradi. Ikki marta tasdiqlashning oldi olingan.

### 4-Qoida: Dinamik Monetizatsiya (Dynamic Monetization)
- **Amalga oshirilishi:**
  - `SystemConfig` jadvali orqali boshqariladi. Kodni qayta yurgizmasdan turib `/admin` dan o‘zgartiriladi:
    1. `freeListingLimit` (masalan, dastlabki 20 ta e'lon bepul).
    2. `chargeMode`:
       - `FREE`: Hammasi bepul (startapning dastlabki oylarida sotuvchilarni jalb qilish uchun).
       - `FIXED_FEE`: Har bir e'lon uchun belgilangan narx (masalan, 5 000 so‘m).
       - `PERCENTAGE`: Qism narxining ma'lum foizi (masalan, 2.0%).
  - Agar sotuvchining limiti tugagan bo‘lsa va hamyonida yetarli pul bo‘lmasa, uning e'loni `DRAFT` (qoralama) holatida saqlanadi va hamyonni to‘ldirish taklif qilinadi.

### 5-Qoida: Smart CSV/Excel Import & Gemini Flash
- **Nega:** Sotuvchilar minglab qismlarni qo‘lda kiritishga erinadi. Excel jadvallari esa tartibsiz bo‘ladi.
- **Amalga oshirilishi:**
  - **Qattiq filtr (Gatekeeper):** Agar qatorda qism nomi (`Part Name`) yoki narxi (`Price`) bo‘lmasa yoki narxi <= 0 bo‘lsa, ushbu qatorlar **AI ga yuborilmasdan oldin tashlab yuboriladi** (tokenlar tejaladi).
  - Saralangan to‘g‘ri qatorlar 50 tadan partiyaga (`batch of 50`) bo‘linib, Google Gemini 2.5 Flash modeliga jo‘natiladi.
  - AI qism nomidan avtomobil rusumi (Cobalt, Gentra...), OEM kodi (masalan, `96473229`), holati (`NEW`, `USED`, `ORIGINAL`, `ANALOG`) va kategoriyasini ajratib beradi.
  - API kaliti bo‘lmagan yoki tarmoq uzilgan holatlar uchun deterministik regex normalizatori zaxirada mavjud.

### 6-Qoida: Real-Time Gibrid So'rovlar (PartRequest)
- **Nega:** Xaridor bozordan topolmagan kamyob detalini tezda topishi kerak.
- **Amalga oshirilishi:**
  - Xaridor detal so‘rovi qoldiradi (nomi, mashina rusumi, yili, kerak bo‘lsa rasmi yoki VIN kodi).
  - Tizim shu mashina brendiga (masalan, Chevrolet) ixtisoslashgan sotuvchilarni topadi va ularning Telegramiga bir zumda quyidagi xabarni yuboradi:
    - *"🔔 Yangi ehtiyot qism so'rovi! Mashina: Chevrolet Cobalt, Qism: Old bamper"*
    - Pastida inline tugma: **[ 💰 Narx taklif qilish (Mini App) ]**
  - Sotuvchi bitta bosish bilan Mini App'da narx taklif qiladi (`/api/requests/[id]/offer`).
  - Xaridorning brauzeridagi jonli sahifada (`/requests/[id]`) SSE oqimi orqali sahifani yangilamasdan takliflar real vaqtda paydo bo‘ladi.

---

## 4. Loyiha Fayl Tuzilmasi

```
Avto Poisk/
├── prisma/
│   ├── schema.prisma              # PostgreSQL 16 ma'lumotlar sxemasi
│   └── seed.ts                    # O'zbekiston mashinalari katalogi va Admin hisobi
├── src/
│   ├── app/
│   │   ├── page.tsx               # Asosiy xaridor sahifasi va tezkor qidiruv
│   │   ├── layout.tsx             # Root layout: TMA skripti, CurrencyProvider, AuthProvider
│   │   ├── admin/page.tsx         # Super Admin Boshqaruv Paneli
│   │   ├── seller/
│   │   │   ├── listings/new/      # Yangi e'lon qo'shish (katalog + rasm yuklash)
│   │   │   └── wallet/            # Sotuvchi balansi va Humo/Uzcard chek yuklash
│   │   ├── requests/[id]/         # Jonli so'rov va sotuvchilar taklifi sahifasi
│   │   └── api/
│   │       ├── admin/config/      # Monetizatsiya va kurs sozlamalari
│   │       ├── admin/topup/[id]/  # Chekni tasdiqlash / rad etish API
│   │       ├── admin/topup/       # Kutilayotgan to'lovlar ro'yxati
│   │       ├── admin/listings/    # E'lonlar moderatsiyasi
│   │       ├── admin/catalog/     # Yangi mashina modellarini qo'shish
│   │       ├── auth/send-otp/     # 6 xonali Email OTP yuborish
│   │       ├── auth/telegram/     # Telegram initData HMAC tekshiruvi
│   │       ├── cars/catalog/      # O'zbekiston avto-katalogi API
│   │       ├── currency/sync/     # CBU Markaziy Bank kursini yangilash
│   │       ├── import/csv/        # Smart CSV filtr + 50-batch Gemini AI
│   │       ├── listings/          # E'lonlar ro'yxati va yaratish
│   │       ├── listings/[id]/contact/ # Telefon / Telegram bosish telemetriyasi
│   │       ├── realtime/          # Server-Sent Events (SSE) jonli oqim
│   │       ├── requests/          # Xaridor so'rovi va Telegram broadcast
│   │       ├── requests/[id]/     # So'rov tafsilotlari
│   │       ├── requests/[id]/offer/ # Sotuvchining narx taklifi
│   │       ├── search/            # Meilisearch ko'p tilli qidiruv
│   │       ├── upload/            # WebP rasmlarni qabul qilish (S3 / lokal)
│   │       ├── user/role/         # Foydalanuvchi rolini oshirish (SELLER)
│   │       └── wallet/topup/      # To'lov chekini jo'natish
│   ├── components/
│   │   ├── PriceDisplay.tsx       # Reaktiv dual-valyuta narx ko'rinishi
│   │   ├── CurrencyToggle.tsx     # [UZS | USD] global almashtirgich
│   │   ├── CarSelector.tsx        # Avtomobil tanlash va VIN dekoder
│   │   ├── ListingCard.tsx        # E'lon kartochkasi
│   │   ├── ImageUploader.tsx      # Brauzerda WebP siqish (<150KB)
│   │   └── PartRequestModal.tsx   # Tezkor qism so'rash oynasi
│   ├── context/
│   │   └── CurrencyContext.tsx    # Valyuta holati va localStorage sinxronizatsiyasi
│   └── lib/
│       ├── auth.ts                # NextAuth v5 sozlamalari
│       ├── currency.ts            # CBU API integratsiyasi va qayta hisoblash
│       ├── meilisearch.ts         # 25 klasterli sinonimlar lug'ati
│       ├── prisma.ts              # Yagona Prisma Client ulanishi
│       ├── realtime.ts            # Redis Pub/Sub va xabarlar avtobusi
│       ├── telegram-auth.ts       # Telegram HMAC-SHA256 tekshiruvi
│       └── telegram-bot.ts        # grammY Telegram bot xabarnomalari
├── tests/                         # Vitest avtomatlashtirilgan testlar to'plami
│   ├── zero-sms-audit.test.ts     # Pullik SMS yo'qligi auditi
│   ├── telegram-auth.test.ts      # HMAC imzo va 24 soatlik muddat testi
│   ├── currency-engine.test.ts    # Valyuta hisob-kitobi va CBU parser testi
│   ├── csv-smart-import.test.ts   # Filtr gatekeeper va 50-batch testi
│   ├── monetization-wallet.test.ts# Quota, to'lovlar va 2x-tasdiqlashdan himoya
│   ├── realtime-sse.test.ts       # SSE xabarlar va brend bo'yicha filter testi
│   ├── meilisearch-synonyms.test.ts# 25 klasterli avto-sinonimlar testi
│   └── schema-model.test.ts       # Prisma sxema va modellar testi
├── Dockerfile                     # Multi-stage Alpine standalone Docker
├── docker-compose.prod.yml        # Next.js, Postgres, Redis, Meilisearch, Nginx
├── nginx/default.conf             # SSE buffer bypass bilan Nginx konfiguratsiyasi
└── .github/workflows/deploy.yml   # AWS EC2 ga avtomatlashtirilgan CI/CD
```

---

## 5. Sinovlar va Sifat Nazorati Natijalari

### A. TypeScript Kompilyatsiyasi
```bash
npx tsc --noEmit
# Natija: 0 xato (kod to'liq qat'iy tiplashtirilgan)
```

### B. Next.js Production Build
```bash
npm run build
# Natija: Standalone build muvaffaqiyatli yaratildi.
# Barcha 26 ta sahifa va API yo'nalishlari optimallashtirildi.
```

### C. Vitest Test To‘plami (40/40 testlar muvaffaqiyatli)
```text
 ✓ tests/csv-smart-import.test.ts (4 tests)
 ✓ tests/currency-engine.test.ts (5 tests)
 ✓ tests/meilisearch-synonyms.test.ts (6 tests)
 ✓ tests/monetization-wallet.test.ts (5 tests)
 ✓ tests/realtime-sse.test.ts (3 tests)
 ✓ tests/schema-model.test.ts (9 tests)
 ✓ tests/telegram-auth.test.ts (5 tests)
 ✓ tests/zero-sms-audit.test.ts (3 tests)

 Test Files: 8 passed (8)
 Tests:      40 passed (40)
```

---

## 6. Serverga Joylash (Deployment) va Ishga Tushirish

Loyihani lokal yoki production VPS serverda ishga tushirish juda oson:

### 1. Ishga tushirish (Local rejimda):
```bash
# 1. Muhit parametrlarini nusxalash
cp .env.example .env

# 2. Prisma mijozini generatsiya qilish
npx prisma generate

# 3. Dasturni ishga tushirish
npm run dev
```

### 2. Ishga tushirish (Docker Compose orqali to‘liq stek):
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
Bu buyruq quyidagi 5 ta xizmatni bitta tarmoqda avtomatik yurgizadi:
1. `app`: Next.js 15 Standalone Alpine container
2. `postgres`: PostgreSQL 16 ma'lumotlar bazasi
3. `redis`: Kesh va Real-Time Pub/Sub
4. `meilisearch`: Ko'p tilli tezkor qidiruv dvigateli
5. `nginx`: SSL sertifikatlar va SSE buferlashni aylanib o'tuvchi proksi

---

## 7. Takliflar Berishingiz Uchun Asosiy Yo‘nalishlar

Hisobot bilan tanishib chiqqach, quyidagi bo‘limlar bo‘yicha o‘z takliflaringizni berishingiz mumkin:

1. **Monetizatsiya va Hamyon:**
   - Dastlabki bepul e'lonlar soni (20 ta yetarlimi yoki ko‘proq/kamroq bo‘lsinmi?)
   - Karta orqali to‘lov qilishda minimal summa (hozirda 10 000 so‘m o‘rnatilgan).
2. **Katalog va Avtomobillar:**
   - Hozirgi katalogda O‘zbekistonning eng ommabop modellari (Chevrolet, Daewoo, Hyundai, Kia, BYD, Chery) kiritilgan. Yana qaysi rusumlarni boshlang‘ich bazaga qo‘shaylik?
3. **Telegram Bot va Mini App interfeysi:**
   - Xabarnoma matnlari, tugmalar ko‘rinishi yoki Mini App menyulariga qo‘shimcha o‘zgartirishlar.
4. **Qidiruv sinonimlari:**
   - 25 ta klasterga yana qaysi mahalliy ustalar ishlatadigan jargon so‘zlarni kiritmoqchisiz?

Iltimos, hisobotni ko‘rib chiqing va o‘z fikr-mulohazalaringiz yoki keyingi talablaringizni bildiring!

