# 📘 AvtoPoisk (АвтоПоиск / Avto Qidiruv) — Loyiha Qo‘llanmasi va Manbasi

> **Hujjat maqsadi:** Ushbu qo‘llanma loyihaning to‘liq mohiyati, biznes mantig‘i, texnologik arxitekturasi, hozirgi holatining xolis auditi (nimalar bor, nimalar chala qolgan) va uni noldan to‘liq ishga tushirish bo‘yicha bosqichma-bosqich yo‘l xaritasini o‘z ichiga oladi.

---

## 📑 Mundarija
1. [Loyiha Pasporti va Biznes Modeli](#1-loyiha-pasporti-va-biznes-modeli)
2. [6 Ta O‘zgarmas Arxitektura Qoidasi](#2-6-ta-ozgarmas-arxitektura-qoidasi)
3. [Texnologik Stack](#3-texnologik-stack)
4. [Loyiha Holatining Haqiqiy Auditi (Reality Check)](#4-loyiha-holatining-haqiqiy-auditi-reality-check)
5. [Fayllar va Papkalar Strukturasi](#5-fayllar-va-papkalar-strukturasi)
6. [Loyihani Noldan Ishga Tushirish Qo‘llanmasi](#6-loyihani-noldan-ishga-tushirish-qollanmasi)
7. [Loyihani Yakunlash Bo‘yicha Yo‘l Xaritasi (Roadmap)](#7-loyihani-yakunlash-boyicha-yol-xaritasi-roadmap)

---

## 1. Loyiha Pasporti va Biznes Modeli

- **Loyiha nomi:** AvtoPoisk (АвтоПоиск / Avto Qidiruv)
- **Mintaqa:** O‘zbekiston (Toshkent, Sergeli, Farhod bozorlari va barcha viloyatlar)
- **Asosiy muammo:** 
  1. O‘zbekiston avtomobil ehtiyot qismlari bozori haddan tashqari tarqoq va asosan jismoniy bozorlarga (Sergeli, Farhod) bog‘langan.
  2. Qismlar nomlari 4 xil tilda/alifboda qidiriladi: o‘zbek lotin (*"tormoz kolodkasi"*), o‘zbek kirill (*"тормоз колодкаси"*), ruscha (*"колодки"*), xalqona jargon (*"nakladka"*, *"stoyka"*, *"bufer"*).
  3. Aksariyat do‘kondor va ustalarda yuridik shaxs (MCHJ) yo‘q, shu sababli Payme Business/Click Merchant kabi rasmiy bank shlyuzlarini ulay olishmaydi.
  4. SMS orqali tasdiqlash (OTP) xizmatlari juda qimmat (har bir SMS 100-250 so‘m), bu esa startap xarajatlarini oshirib yuboradi.
- **Yechim (Gibrid Platforma):**
  - **Veb-ilova (Web App):** Kompyuter va mobil brauzerlar uchun moslashuvchan portal.
  - **Telegram Mini App (TMA):** Telegram ichida to‘g‘ridan-to‘g‘ri ochiladigan, 100% mobilga moslashgan ilova.
  - **Telegram Bot (`@avtopoisk_bot`):** Xaridor yangi qism so‘raganda sotuvchilarga xabar beruvchi va taklif yuborish imkonini beruvchi bot.
  - **Super Admin Paneli (`/admin`):** Valyuta kurslari, to‘lov cheklarini tasdiqlash va tizim sozlamalari.

---

## 2. 6 Ta O‘zgarmas Arxitektura Qoidasi

Ushbu 6 ta qoida loyihaning poydevori bo‘lib, kelgusida ishlab chiqish jarayonida ham ularga qat'iy rioya qilinishi shart:

| # | Qoida | Izoh va Amalga Oshirilishi |
|---|---|---|
| **1** | **ZERO SMS (SMS OTP umuman yo‘q)** | Pullik SMS xizmatlari (Eskiz, PlayMobile, Twilio) mutlaqo ishlatilmaydi. Buning o‘rniga Web uchun: **Google OAuth** va **Email OTP** (Nodemailer, bepul). TMA uchun esa: Telegramning kriptografik **`initData` HMAC-SHA256** tekshiruvi. |
| **2** | **Dual Currency Engine (Ikki valyutali tizim)** | Barcha e'lonlar bazada ham `priceUsd`, ham `priceUzs` qiymatini saqlaydi. O‘zbekiston Markaziy Banki (CBU) API'sidan jonli kurs olinadi yoki Admin qo‘lda o‘rnatadi. Foydalanuvchi yuqoridagi `[UZS \| USD]` tugmasini bosganda sahifa yangilanmasdan (zero reload) barcha narxlar darhol o‘zgaradi. |
| **3** | **Manual Wallet Top-Up (MCHJ talab qilinmaydi)** | Sotuvchilar ichki hamyonni to‘ldirish uchun adminning Humo/Uzcard kartasiga pul o‘tkazib, chek skrinshotini yuklaydi (`TopUpRequest`). Admin `/admin` da bitta bosish bilan chekni tasdiqlaydi va sotuvchining balansi atomik oshadi. |
| **4** | **Dinamik Monetizatsiya** | Kodni o‘zgartirmasdan turib `/admin` dan boshqariladi: `freeListingLimit` (masalan, birinchi 20 ta e'lon bepul), so‘ng `chargeMode`: `FREE` (bepul rejim), `FIXED_FEE` (har bir e'lon uchun 5 000 so‘m) yoki `PERCENTAGE` (detal narxidan 2%). |
| **5** | **Smart CSV/Excel Import & Gemini AI** | Sotuvchilar minglab qismlarni Excel/CSV orqali yuklashlari mumkin. Nomi yoki narxi yo‘q qatorlar AI ga bormasdan darhol tashlab yuboriladi (tokenlar tejaladi). To‘g‘ri qatorlar 50 tadan partiyaga bo‘linib, **Google Gemini 2.5 Flash** ga yuboriladi va avtomatik ravishda mashina rusumi, OEM kodi, holati va nomi ajratiladi. |
| **6** | **Real-Time Hybrid So‘rovlar (PartRequest)** | Xaridor o‘zi izlagan detalni topa olmasa, so‘rov qoldiradi. Tizim ushbu mashina brendiga mos barcha sotuvchilarga Telegram bot orqali inline tugmali xabar yuboradi (*"💰 Narx taklif qilish"*). Sotuvchi narx berganida, xaridorning ekranida **SSE (Server-Sent Events)** orqali jonli yangilanadi. |

---

## 3. Texnologik Stack

- **Frontend & Fullstack:** Next.js 15 (App Router, React 19, TypeScript, Server Actions)
- **Styling:** TailwindCSS + Shadcn/UI primitives + Lucide Icons
- **Database & ORM:** PostgreSQL 16 + Prisma ORM (20+ modellar)
- **Qidiruv Tizimi:** Meilisearch (25 klasterli ko‘p tilli avto-sinonimlar lug‘ati, <30ms javob)
- **Real-Time:** Redis Pub/Sub + Server-Sent Events (SSE) (Nginx buffer chetlab o‘tilgan)
- **Telegram:** `grammy` (Bot) + `@twa-dev/sdk` (Mini App)
- **Sun'iy Intellekt:** `@google/generative-ai` (`gemini-2.5-flash`)
- **Media:** `browser-image-compression` (brauzerda WebP formatga <150KB qilib siqish)
- **Testlash:** Vitest (8 ta test to‘plami, 40 ta test)
- **Konteynerlar:** Docker, Docker Compose, Nginx

---

## 4. Loyiha Holatining Haqiqiy Auditi (Reality Check)

Siz haqsiz: loyihada asosiy kod arxitekturasi va testlar yozilgan bo‘lsa-da, **u amalda boshlang‘ich nuqtada qolgan** va real muhitda ishlab ketishi uchun quyidagi jiddiy bo‘shliqlarni to‘ldirish zarur:

### 🟢 Nimalar yozilgan va ishlaydi:
1. `npm test` buyrug‘i bilan barcha **40 ta unit test** muvaffaqiyatli o‘tadi (valyuta, SMS audit, HMAC tekshiruv, sinonimlar, CSV gatekeeper).
2. `npm run build` muvaffaqiyatli yakunlanadi (TypeScript va sahifalar sintaktik to‘g‘ri).
3. Prisma modeli mukammal loyihalashtirilgan (`schema.prisma` da 20 dan ortiq modellar, munosabatlar va indekslar bor).
4. O‘zbekiston avtomobillari (Chevrolet Cobalt, Gentra, Nexia, Damas, BYD, Kia, Hyundai...) katalogi va seed skripti mavjud.

### 🔴 Amalda ishlamayotgan / Chala qolgan joylar (Boshlang‘ich nuqtada to‘xtagan sabablar):
1. **Git versiyalar nazorati mavjud emas:** Papkada `.git` yo‘q! Loyihada hech qanday commit tarixi mavjud emas.
2. **Ma'lumotlar bazasi ko‘tarilmagan:**
   - Hech qanday PostgreSQL konteyneri yoki lokal baza ishlamayapti.
   - `prisma/migrations` papkasi yo‘q (ya'ni `prisma migrate dev` hech qachon yurgizilmagan).
3. **Kirish (`/login`) sahifasi yo‘q:**
   - `src/lib/auth.ts` faylida `pages: { signIn: '/login' }` deb sozlangan.
   - Ammo `src/app/login` sahifasi umuman yaratilmagan! Foydalanuvchi tizimga kirmoqchi bo‘lsa 404 xatosi chiqadi.
4. **Telegram Mini App avtomatik logini ulanmagan:**
   - Backendda `/api/auth/telegram` API tayyor.
   - Ammo frontendda (`layout.tsx` yoki `AuthProvider.tsx`) Telegram ochilganda `window.Telegram.WebApp.initData` ni ushbu endpointga jo‘natib avtomatik sessiya ochadigan kod mavjud emas.
5. **Yo‘q API endpointiga so‘rov:**
   - `src/app/seller/listings/new/page.tsx` fayli `/api/seller/billing-status` ga `fetch` qiladi.
   - Ammo bunday API yo‘li mavjud emas (natijada e'lon qo‘shish sahifasida xatolik yuzaga keladi).
6. **CSV Import uchun foydalanuvchi interfeysi (UI) yo‘q:**
   - Backendda `/api/import/csv` to‘liq yozilgan.
   - Lekin sotuvchi Excel yoki CSV faylini yuklashi uchun saytda hech qanday tugma yoki sahifa yo‘q.
7. **Komponentlar dublikatsiyasi mavjud:**
   - Masalan: `components/CarSelector.tsx` va `components/search/CarSelector.tsx`, `components/PriceDisplay.tsx` va `components/ui/PriceDisplay.tsx` kabi fayllar bir xil nusxada ikkitadan mavjud.
8. **Barcha `.env` kalitlari placeholder:**
   - Telegram Bot Token, Gemini API Key, Google OAuth ID/Secret va SMTP sozlamalari kiritilmagan.

---

## 5. Fayllar va Papkalar Strukturasi

```
Avto Poisk/
├── .env                       # Muhit o‘zgaruvchilari (parollar, kalitlar)
├── Dockerfile                 # Standalone production Dockerfile
├── docker-compose.prod.yml    # Postgres, Redis, Meilisearch, App, Nginx
├── package.json               # Kutubxonalar va skriptlar
├── prisma/
│   ├── schema.prisma          # PostgreSQL ma'lumotlar sxemasi
│   └── seed.ts                # O‘zbekiston mashina modellari va admin seed
├── src/
│   ├── app/
│   │   ├── page.tsx           # Bosh sahifa (Xaridor qidiruv tizimi)
│   │   ├── layout.tsx         # Asosiy shablon (Navbar, Footer, TMA script)
│   │   ├── admin/page.tsx     # Super Admin boshqaruv paneli
│   │   ├── seller/
│   │   │   ├── listings/new/  # Yangi e'lon qo‘shish sahifasi
│   │   │   └── wallet/        # Hamyon va to‘lov chekini yuklash sahifasi
│   │   ├── requests/[id]/     # Detal so‘rovi va jonli narx takliflari
│   │   └── api/               # Barcha backend API yo‘nalishlari (20+)
│   ├── components/            # UI komponentlar (CarSelector, PriceDisplay, ...)
│   ├── context/
│   │   └── CurrencyContext.tsx# Jonli UZS/USD almashinuv konteksti
│   └── lib/                   # Biznes mantiq (auth, currency, meili, bot, sse)
└── tests/                     # 8 ta avtomatlashtirilgan Vitest testlari
```

---

## 6. Loyihani Noldan Ishga Tushirish Qo‘llanmasi

Ushbu qadamlar orqali loyihani noldan ishchi holatga keltirishingiz mumkin:

### 1-qadam: Git omborini ishga tushirish
```bash
cd "/home/umarov-baxtiyor/Avto Poisk"
git init
git add .
git commit -m "feat: initial commit of AvtoPoisk project"
```

### 2-qadam: Yordamchi xizmatlarni (Postgres, Redis, Meilisearch) yoqish
Docker orqali faqat ma'lumotlar bazasi va kesh xizmatlarini ishga tushiramiz:
```bash
docker compose -f docker-compose.prod.yml up -d postgres redis meilisearch
```
Konteynerlar holatini tekshirish:
```bash
docker ps
```

### 3-qadam: Ma'lumotlar bazasini yaratish va dastlabki ma'lumotlarni yuklash (Prisma Migration & Seed)
```bash
# Migratsiya yaratish va bazaga qo'llash
npx prisma migrate dev --name init

# Avtomobillar katalogi va admin foydalanuvchini bazaga kiritish
npx tsx prisma/seed.ts
```

### 4-qadam: Muhit o‘zgaruvchilarini (`.env`) sozlash
`.env` faylini oching va quyidagi minimal parametrlarni to‘ldiring:
- `DATABASE_URL`: `postgresql://avtopoisk:securepassword@localhost:5432/avtopoisk_db?schema=public`
- `TELEGRAM_BOT_TOKEN`: `@BotFather` orqali yangi bot ochib olingan token.
- `GEMINI_API_KEY`: Google AI Studio'dan olingan bepul API kalit (CSV import uchun).

### 5-qadam: Dasturni ishlab chiqish (Development) rejimida yoqish
```bash
npm run dev
```
Brauzerda oching: `http://localhost:3000`

---

## 7. Loyihani Yakunlash Bo‘yicha Yo‘l Xaritasi (Roadmap)

Loyihani to‘liq tayyor MVP (Minimum Viable Product) holatiga olib chiqish uchun quyidagi 5 ta vazifani ketma-ket bajarish lozim:

```mermaid
flowchart TD
    A["1. Infratuzilma & Baza (Git, Postgres, Prisma Migrate, Seed)"] --> B["2. Auth & Yetishmayotgan API (/login, /api/seller/billing-status, TMA login)"]
    B --> C["3. CSV Import UI & Frontend tozalash (Dublikatlarni yo'qotish)"]
    C --> D["4. Telegram Bot & TMA Real integratsiyasi (BotFather, WebApp URL)"]
    D --> E["5. Meilisearch Indekslash & E2E Testing (Production Deploy)"]
```

### 1-Bosqich: Infratuzilmani sozlash (1-2 soat)
- [ ] Git omborini yaratish va birinchi commitni amalga oshirish.
- [ ] Docker orqali Postgres, Redis va Meilisearch'ni ishga tushirish.
- [ ] Prisma migratsiyasini bajarish va `prisma/seed.ts` orqali avtomobillar bazasini yuklash.

### 2-Bosqich: Chala backend va avtorizatsiyani to‘g‘rilash (2-3 soat)
- [ ] `/login` sahifasini yaratish (Google bilan kirish va 6 xonali Email OTP kiritish formasi).
- [ ] `src/app/api/seller/billing-status/route.ts` API endpointini yaratish (sotuvchining balansi, bepul e'lonlar limiti va to‘lov shartlarini qaytaruvchi API).
- [ ] Telegram Mini App'da avtomatik tizimga kirish kodini `AuthProvider` ga ulash (`Telegram.WebApp.initData` orqali).
- [ ] Yuqori Navbar'ga "Kirish / Profil / Chiqish" tugmalarini joylashtirish.

### 3-Bosqich: Yetishmayotgan interfeyslarni (UI) qo‘shish (2-3 soat)
- [ ] Sotuvchilar kabinetiga **"Excel/CSV orqali ommaviy yuklash"** sahifasini (`/seller/import`) qo‘shish va uni `/api/import/csv` bilan ulash.
- [ ] Dublikat komponentlarni tozalash (masalan, `components/` ildizidagi ortiqcha fayllarni o‘chirish, faqat modulli papkalarni qoldirish).
- [ ] E'lon kartasini bosganda to‘liq ma'lumot chiqadigan detal sahifasini (`/listings/[id]`) yaratish.

### 4-Bosqich: Telegram Bot va Mini App real sinovi (2 soat)
- [ ] `@BotFather` orqali rasmiy bot yaratish (`@avtopoisk_bot`).
- [ ] Menu Button'ga WebApp URL (`https://your-domain.uz`) ni biriktirish.
- [ ] Yangi so‘rov (PartRequest) tushganda sotuvchilarga botdan xabarlar borishini va inline tugma orqali narx taklif qilinishini tekshirish.

### 5-Bosqich: Meilisearch indekslash va Production Deploy (2 soat)
- [ ] Bazadagi barcha e'lonlarni Meilisearch qidiruv tizimiga sinxronizatsiya qiluvchi skriptni yurgizish.
- [ ] VPS serverda `docker-compose.prod.yml` orqali Nginx + SSL bilan jonli domen ostida ishga tushirish.

---

> 💡 **Xulosa:** AvtoPoisk — poydevori, arxitektura qoidalari va backend mantig‘i juda puxta o‘ylangan, ammo bog‘lovchi bo‘g‘inlari (baza migratsiyasi, kirish sahifasi, TMA avto-logini, CSV interfeysi) ulanmaganligi sababli "boshlang‘ich nuqtada qolib ketgan" loyihadir. Yuqoridagi 5 bosqichli yo‘l xaritasi orqali loyihani qisqa vaqt ichida to‘liq ishga tushirish mumkin.
