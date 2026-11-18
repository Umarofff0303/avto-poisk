# AvtoPoisk (АвтоПоиск / Avto Qidiruv)

**AvtoPoisk** is a production-ready hybrid auto-parts marketplace for Uzbekistan combining a Responsive Web App, Telegram Mini App (TMA), Telegram Bot, and Super Admin Control Panel in a unified Next.js 15 App Router codebase.

---

## 🚀 Key Features & Non-Negotiable Architecture

1. **NO SMS AUTH:** 
   - Strict prohibition of paid SMS OTP.
   - Dual authentication: Auth.js (Google OAuth + 6-digit Email OTP via Nodemailer) for Web, and cryptographic Telegram `initData` HMAC-SHA256 validation for Telegram Mini App.

2. **DUAL CURRENCY ENGINE:**
   - All listings persist both `priceUsd` and `priceUzs`.
   - Real-time exchange rate fetched from Central Bank of Uzbekistan (CBU) (`https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/`) with Admin manual override support.
   - Instant zero-reload `[UZS | USD]` global toggle across the UI via reactive React `CurrencyContext`.

3. **MANUAL WALLET TOP-UP (NO LLC/MCHJ REQUIRED):**
   - Sellers top up their internal balance by transferring to an admin bank card (Humo/Uzcard) and uploading a receipt screenshot (`TopUpRequest`).
   - Admin reviews and approves receipts in `/admin`, atomically crediting `User.walletBalance` and notifying seller in real-time.

4. **DYNAMIC MONETIZATION:**
   - Managed in real-time via `SystemConfig` in `/admin`.
   - Supports `freeListingLimit` (e.g. first 20 listings free) and `chargeMode` (`FREE` | `FIXED_FEE` | `PERCENTAGE`).

5. **SMART CSV/EXCEL IMPORT:**
   - Strict local pre-filter gatekeeper drops invalid rows (missing `Part Name` or `Price <= 0`) BEFORE calling AI.
   - Batches valid rows (50 per request) to **Google Gemini 2.5 Flash** (`@google/generative-ai`) to extract `brand`, `model`, `oemNumber`, `condition`, and `normalizedTitle`, with deterministic regex fallback.

6. **REAL-TIME HYBRID REQUESTS:**
   - When a buyer submits a `PartRequest`, it broadcasts immediately to matching sellers via Telegram Bot (with Inline WebApp button *"💰 Narx taklif qilish"*) AND pushes live updates to the buyer's browser via Server-Sent Events (`/api/realtime`).

7. **CLIENT-SIDE WEBP COMPRESSION:**
   - Photos compressed to WebP under 150KB (max 1200px) directly in browser Web Workers via `browser-image-compression` before upload (AWS S3 or local volume fallback).

8. **MULTI-SCRIPT SEARCH ENGINE:**
   - Meilisearch integration with 25-cluster automotive synonym dictionary mapping Uzbek Latin, Uzbek Cyrillic, Russian, and English terms.

---

## 🛠 Tech Stack

- **Framework:** Next.js 15 (App Router, React 19, Server Actions + Route Handlers, Standalone output)
- **Styling:** TailwindCSS + Shadcn/UI primitives + Lucide Icons (Mobile-first design for TMA)
- **Database & ORM:** PostgreSQL 16 + Prisma ORM
- **Authentication:** NextAuth v5 (Auth.js) + Telegram HMAC-SHA256
- **Bot & TMA:** `grammy` + `@twa-dev/sdk`
- **Search:** Meilisearch with multi-script synonym dictionary
- **Real-Time:** Redis Pub/Sub + Server-Sent Events (SSE with Nginx buffer bypass)
- **AI Normalization:** `@google/generative-ai` (`gemini-2.5-flash`)
- **Containerization:** Multi-stage Alpine `Dockerfile`, `docker-compose.prod.yml`, Nginx reverse proxy

---

## ⚡️ Tezkor Ishga Tushirish (Quickstart — 5 Qadam)

Loyiha lokal kompyuterda yoki dev serverda quyidagi 5 ta qadam bilan darhol ishga tushadi:

```bash
# 1-qadam: Bog'liqliklarni o‘rnatish
npm install

# 2-qadam: Muhit o‘zgaruvchilarini nusxalash (.env)
cp .env.example .env

# 3-qadam: Dev infratuzilmani (PostgreSQL, Redis, Meilisearch) ishga tushirish,
# migratsiyalarni yurgizish va boshlang‘ich katalog/admin ma’lumotlarini kiritish:
npm run dev:setup

# 4-qadam: Qidiruv tizimi indeksini sinxronlash:
npm run search:sync

# 5-qadam: Dasturni va Telegram botni ishga tushirish:
npm run dev           # Next.js web ilova (http://localhost:3000)
# alohida terminalda:
npm run bot:dev       # Telegram grammY bot (long polling)
```

Tizim salomatligini tekshirish: `curl http://localhost:3000/api/health` → `{"db":"ok","redis":"ok","meili":"ok"}`.

---

## 📖 Qo‘llanmalar va Hujjatlar

- 🚀 [DEPLOY.md](docs/DEPLOY.md) — VPS serverga Docker, Nginx, SSL va zaxira nusxalash bilan deploy qilish.
- 🤖 [TELEGRAM_SETUP.md](docs/TELEGRAM_SETUP.md) — BotFather, HTTPS tunnel, WebApp menyu tugmasi va E2E sinov.
- **Containerization:** Multi-stage Alpine `Dockerfile`, `docker-compose.prod.yml`, Nginx reverse proxy

---

## 📁 Project Structure

```
Avto Poisk/
├── prisma/
│   ├── schema.prisma              # PostgreSQL 16 schema & models
│   └── seed.ts                    # Uzbekistan car catalog & default admin seed
├── src/
│   ├── app/
│   │   ├── page.tsx               # Buyer marketplace & instant search
│   │   ├── layout.tsx             # Root layout with TMA script & CurrencyProvider
│   │   ├── admin/page.tsx         # Super Admin Control Panel (Monetization & Top-Ups)
│   │   ├── seller/
│   │   │   ├── listings/new/      # New part listing creation
│   │   │   └── wallet/            # Seller wallet balance & receipt upload
│   │   ├── requests/[id]/         # Live part request & seller offer bidding
│   │   └── api/
│   │       ├── admin/config/      # Monetization & exchange rate controls
│   │       ├── admin/topup/[id]/  # Atomic top-up approval/rejection
│   │       ├── auth/send-otp/     # 6-digit Email OTP generator (Zero SMS)
│   │       ├── auth/telegram/     # Telegram Mini App HMAC-SHA256 validation
│   │       ├── currency/sync/     # CBU exchange rate sync & bulk price updater
│   │       ├── import/csv/        # Pre-filter gatekeeper + 50-row Gemini batch
│   │       ├── listings/          # Active listings & contact clicks telemetry
│   │       ├── realtime/          # Server-Sent Events (SSE) live stream
│   │       ├── requests/          # PartRequest creation & Telegram broadcast
│   │       ├── search/            # Meilisearch multi-lingual fuzzy search
│   │       ├── telegram/webhook/  # grammY Telegram Bot webhook
│   │       └── upload/            # Compressed WebP image upload handler
│   ├── components/
│   │   ├── PriceDisplay.tsx       # Reactive dual-currency display
│   │   ├── CurrencyToggle.tsx     # Global [UZS | USD] switch
│   │   ├── CarSelector.tsx        # Uzbekistan car model selector & VIN decoder
│   │   ├── ListingCard.tsx        # Responsive listing card
│   │   ├── ImageUploader.tsx      # Browser WebP compressor (<150KB)
│   │   └── PartRequestModal.tsx   # Instant part request modal
│   ├── context/
│   │   └── CurrencyContext.tsx    # Reactive currency state & localStorage sync
│   └── lib/
│       ├── auth.ts                # NextAuth v5 configuration
│       ├── currency.ts            # CBU live rate fetcher & recalculator
│       ├── meilisearch.ts         # 25-cluster synonym dictionary & indexer
│       ├── prisma.ts              # Global Prisma Client instance
│       ├── realtime.ts            # Redis Pub/Sub & EventEmitter bus
│       ├── telegram-auth.ts       # Cryptographic initData HMAC validator
│       └── telegram-bot.ts        # grammY Telegram bot & notification dispatcher
├── tests/                         # Automated verification test suite (Vitest)
│   ├── zero-sms-audit.test.ts     # Proof of zero paid SMS
│   ├── telegram-auth.test.ts      # HMAC-SHA256 signature & expiry verification
│   ├── currency-engine.test.ts    # Dual currency conversion & CBU rate parsing
│   ├── csv-smart-import.test.ts   # Pre-filter gatekeeper & 50-row batching
│   ├── monetization-wallet.test.ts# Quota limits, fee calculation & topup approval
│   ├── realtime-sse.test.ts       # SSE event emission & seller brand targeting
│   ├── meilisearch-synonyms.test.ts# 25-cluster automotive synonym coverage
│   └── schema-model.test.ts       # Prisma schema & model specifications
├── Dockerfile                     # Multi-stage standalone Alpine build
├── docker-compose.prod.yml        # Production multi-container composition
├── nginx/default.conf             # Nginx reverse proxy with SSE buffer bypass
└── .github/workflows/deploy.yml   # Automated AWS EC2 CI/CD pipeline
```

---

## ⚡️ Quickstart in 5 Steps (Development)

Get the entire full-stack application running locally in under 3 minutes:

```bash
# 1. Clone repository and navigate to root
git clone https://github.com/your-org/avtopoisk.git && cd "Avto Poisk"

# 2. Copy and configure environment variables
cp .env.example .env

# 3. Bootstrap dev infrastructure (Postgres, Redis, Meilisearch, Prisma migrate & seed)
npm run dev:setup

# 4. Start Next.js development server
npm run dev

# 5. Start Telegram Bot in dev polling mode (in a separate terminal)
npm run bot:dev
```

- Web App: `http://localhost:3000`
- Super Admin: `http://localhost:3000/admin`
- Healthcheck: `http://localhost:3000/api/health`

---

## 🧪 Verification & Automated Testing

Run the full automated test suite using Vitest:

```bash
npm test
```

All 13 test suites pass cleanly (**63 passing tests**):
- ✅ `tests/zero-sms-audit.test.ts` — Proof of zero paid SMS dependencies
- ✅ `tests/telegram-auth.test.ts` — HMAC-SHA256 signatures, replay attack & expiry prevention
- ✅ `tests/currency-engine.test.ts` — Dual currency conversion, CBU API rate parser & Redis caching
- ✅ `tests/csv-smart-import.test.ts` — Pre-filter gatekeeper & 50-row batching
- ✅ `tests/monetization-wallet.test.ts` — Quota limits, fee calculation & atomic top-up approval
- ✅ `tests/realtime-sse.test.ts` — SSE event emission, seller brand targeting & leak prevention
- ✅ `tests/meilisearch-synonyms.test.ts` — 25-cluster automotive synonym & transliteration coverage
- ✅ `tests/schema-model.test.ts` — Prisma schema, Decimal money fields & model specifications
- ✅ `tests/auth-otp.test.ts` — Email OTP lockout, SHA-256 tokens & Redis rate limits
- ✅ `tests/billing-status.test.ts` — Dynamic monetization, free quota & fee calculation
- ✅ `tests/gemini-safety-filter.test.ts` — Gemini safety block recursive binary splitting & `NEEDS_REVIEW`
- ✅ `tests/offer-parser.test.ts` — Regex & text parser for seller Telegram bot offer prices
- ✅ `tests/part-request-bot-flow.test.ts` — PartRequest broadcast, 40ms rate limiter & Telegram 64-byte callbacks

---

## 🚢 Production Deployment

For complete VPS setup, SSL certificates, automated cron jobs, and database disaster recovery, see [docs/DEPLOY.md](docs/DEPLOY.md).

Quick production launch with Docker Compose:

```bash
# Build and run all services in background
docker compose -f docker-compose.prod.yml up -d --build

# Sync Meilisearch search index
docker compose -f docker-compose.prod.yml exec app npm run search:sync

# Set Telegram bot webhook
docker compose -f docker-compose.prod.yml exec app npm run bot:webhook
```

