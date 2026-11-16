# Project: AvtoPoisk

## Architecture
AvtoPoisk is a unified, production-ready hybrid auto-parts marketplace for Uzbekistan combining a Responsive Web App, Telegram Mini App (TMA), Telegram Bot, and Super Admin Control Panel in a Next.js 15 App Router codebase.

### Module Boundaries & Tech Stack
- **Framework:** Next.js 15 (App Router, TypeScript, React 19, Server Actions + Route Handlers)
- **Styling & UI:** TailwindCSS, Shadcn/UI primitives, Lucide Icons, Mobile-first TMA layout (100dvh viewport, safe area insets)
- **Database & ORM:** PostgreSQL 16 schema with Prisma ORM client (with SQLite dev/test fallback if Postgres port unavailable)
- **Authentication:** Auth.js (NextAuth v5 beta) with Google OAuth, Nodemailer 6-digit Email OTP (console fallback in dev), strict ZERO paid SMS OTP constraint, cryptographic Telegram Mini App `initData` HMAC-SHA256 validation
- **Telegram Platform:** `grammy` framework (Webhook handler `/api/telegram/webhook` + dev polling) and `@twa-dev/sdk` client
- **Currency Engine:** Central Bank of Uzbekistan (CBU) live rate fetcher (`https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/`), Admin manual rate override, dual-price persistence (`priceUsd`, `priceUzs`), global reactive `CurrencyContext` (`[UZS | USD]`) without page reload
- **Monetization & Wallet:** Dynamic `SystemConfig` (`freeListingLimit`, `chargeMode: FREE | FIXED_FEE | PERCENTAGE`), Humo/Uzcard receipt upload (`TopUpRequest`), real-time admin approval queue crediting `User.walletBalance`
- **Search Engine:** Meilisearch listing index with 25-cluster multi-script synonym dictionary (Uzbek Latin, Uzbek Cyrillic, Russian, English)
- **Real-Time Engine:** Redis Pub/Sub (with in-memory EventEmitter fallback) + Server-Sent Events (`/api/realtime`)
- **CSV & Media Pipeline:** Strict CSV pre-filter gatekeeper dropping rows missing Part Name or Price before batching valid rows (50 per request) to Gemini 2.5 Flash (`@google/generative-ai`), client-side WebP compression (<150KB) via `browser-image-compression`, dual S3 / local volume storage handler

---

## Feature Inventory
Every feature identified during the Survey phase is mapped to an assigned milestone below:

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Node.js & Tooling Bootstrap | Portable standalone Node.js LTS setup in user space (`~/.local/node`) without sudo | M1 | Survey 1 |
| 2 | Next.js 15 App Router Scaffolding | Next.js 15 App Router, TypeScript, TailwindCSS, Shadcn/UI primitives, Lucide icons | M1 | Survey 2 |
| 3 | Mobile-First TMA Viewport Layout | 100dvh viewport, safe-area insets, mobile bottom nav, desktop header | M1 | Survey 2 |
| 4 | PostgreSQL 16 & Prisma ORM Schema | Complete schema: User, Listing, CarBrand, CarModel, Wallet, TopUp, PartRequest, SystemConfig | M1 | Survey 2 |
| 5 | Seed Script & Vehicle Catalog | Initial seeds for Uzbekistan car models (Chevrolet, Daewoo, Hyundai, BYD) and SystemConfig | M1 | Survey 2 |
| 6 | Auth.js (NextAuth v5) Foundation | Unified session management with Prisma adapter and cookie persistence | M2 | Survey 2 |
| 7 | Google OAuth Provider | Standard Google OAuth login for Web users | M2 | Survey 2 |
| 8 | Nodemailer Email OTP Provider | 6-digit Email OTP login with dev console fallback | M2 | Survey 2 |
| 9 | Strict ZERO Paid SMS Enforcement | Absolute prohibition of paid SMS OTP services or endpoints | M2 | Survey 2 |
| 10 | Telegram Mini App HMAC-SHA256 Auth | Endpoint `/api/auth/telegram` validating `window.Telegram.WebApp.initData` | M2 | Survey 2 |
| 11 | grammY Bot Framework Integration | Telegram bot setup with `/start`, webhook handler, and dev runner | M2 | Survey 2 |
| 12 | `@twa-dev/sdk` Mini App Integration | Client SDK for viewport expand, theme sync, native buttons, and haptics | M2 | Survey 2 |
| 13 | Seller Onboarding & Profile Upgrade | Role switch to SELLER with phone, region, and specialization brands | M2 | Survey 2 |
| 14 | Reactive Currency Context & Provider | Global React context with `localStorage` and `NEXT_CURRENCY` cookie persistence | M3 | Survey 2 |
| 15 | Instant Zero-Reload Currency Toggle | Navbar switch `[UZS \| USD]` instantly updating `<PriceDisplay />` across the DOM | M3 | Survey 2 |
| 16 | Dual-Price Display Component | `<PriceDisplay />` rendering formatted prices with primary/secondary currency | M3 | Survey 2 |
| 17 | CBU Live Rate Fetcher | Fetches daily rate from `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/` | M3 | Survey 3 |
| 18 | Admin Exchange Rate Override | Manual rate override in `SystemConfig.usdToUzsRate` bypassing CBU | M3 | Survey 3 |
| 19 | Atomic Listing Price Recalculator | SQL bulk update recalculating secondary currency from base currency | M3 | Survey 3 |
| 20 | Free Quota Listing Enforcement | Enforces `freeListingLimit` per seller before deducting fees | M3 | Survey 3 |
| 21 | Dynamic Charge Mode Calculator | Computes listing fee based on `chargeMode`: `FREE`, `FIXED_FEE`, `PERCENTAGE` | M3 | Survey 3 |
| 22 | Humo/Uzcard Manual Top-Up Request | Receipt upload creating `TopUpRequest` (`status: PENDING`) | M3 | Survey 3 |
| 23 | Admin Real-Time Top-Up Approval | Real-time approval in `/admin` crediting `User.walletBalance` via transaction | M3 | Survey 3 |
| 24 | Meilisearch Listing Index & Config | Index configuration with searchable/filterable attributes | M4 | Survey 3 |
| 25 | Multi-Script Auto-Parts Synonyms | 25-cluster synonym dictionary (Uzbek Latin, Cyrillic, Russian, English) | M4 | Survey 3 |
| 26 | Client-Side WebP Image Compression | WebP compression (<150KB) in browser using `browser-image-compression` | M4 | Survey 3 |
| 27 | Dual Storage Provider with Fallback | Storage handler supporting S3 and local volume fallback | M4 | Survey 3 |
| 28 | Strict CSV Data Pre-Filtering Gate | Drops rows missing Part Name or Price BEFORE calling AI API | M4 | Survey 3 |
| 29 | Gemini 2.5 Flash Batch Normalizer | Batches valid rows (up to 50 per prompt) to `@google/generative-ai` with regex fallback | M4 | Survey 3 |
| 30 | Redis Pub/Sub Event Bus | Distributed messaging bus with in-memory EventEmitter fallback | M5 | Survey 3 |
| 31 | Server-Sent Events Route (`/api/realtime`)| Real-time SSE streaming with keepalive pings and `X-Accel-Buffering: no` | M5 | Survey 3 |
| 32 | PartRequest Creation & Matching | Buyer request submission modal and matching seller resolution | M5 | Survey 3 |
| 33 | Telegram Bot PartRequest Broadcast | Dispatches Telegram alert with inline button `["Borda bor / Narx berish"]` | M5 | Survey 3 |
| 34 | Live Offers Comparison Stream | Real-time SSE updates for buyer viewing seller bids on `/requests/[id]` | M5 | Survey 3 |
| 35 | Super Admin Control Panel | Admin dashboard for Monetization, Top-Up Approvals, and Listing Moderation | M5 | Survey 3 |
| 36 | Full E2E Verification Suite Pass | 100% pass of Tiers 1-4 opaque-box automated test suite | M6 | Survey 3 |
| 37 | Adversarial Hardening (Tier 5) | White-box adversarial testing, edge-case hardening, and test audit | M6 | Survey 3 |

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| E2E | E2E Testing Track | Test infra, test runners, Tiers 1-4 test suite generation deriving TEST_READY.md | none | IN_PROGRESS |
| M1 | Environment Bootstrap & Core Architecture | Node setup, Next.js 15 scaffold, Tailwind, Shadcn, PostgreSQL 16 Prisma schema & seed | none | IN_PROGRESS |
| M2 | Authentication & Telegram Platform | Auth.js (Google + Email OTP), Zero SMS, Telegram Mini App HMAC-SHA256, grammY bot | M1 | PLANNED |
| M3 | Dual Currency Engine & Dynamic Monetization | CurrencyContext, CBU rate sync, SystemConfig dynamic fees, Humo/Uzcard TopUp | M1, M2 | PLANNED |
| M4 | Search, Media Pipeline & Smart CSV Import | Meilisearch synonyms, WebP compression, pre-filtered CSV + Gemini Flash batching | M1, M3 | PLANNED |
| M5 | Real-Time Hybrid Requests & Super Admin | Redis Pub/Sub + SSE, PartRequest bot broadcast, live offer stream, /admin panel | M2, M3, M4 | PLANNED |
| M6 | Final Verification & Adversarial Hardening | Phase 1: 100% E2E test pass (Tiers 1-4); Phase 2: Tier 5 adversarial hardening | M1-M5, E2E | PLANNED |

---

## Code Layout
```
src/
├── app/
│   ├── (app)/                          # Public & Authenticated Web / TMA layout
│   │   ├── layout.tsx                  # App layout: Navbar, MobileBottomNav, TMA container
│   │   ├── page.tsx                    # Buyer search, categories, listings
│   │   ├── listings/
│   │   │   ├── [id]/page.tsx           # Listing details page
│   │   ├── requests/
│   │   │   ├── page.tsx                # Buyer PartRequests
│   │   │   └── [id]/page.tsx           # Live offers comparison for request
│   │   └── seller/
│   │       ├── layout.tsx              # Seller dashboard layout
│   │       ├── page.tsx                # Seller overview
│   │       ├── listings/
│   │       │   ├── page.tsx            # Seller's listings table
│   │       │   └── new/page.tsx        # New listing form (fee enforcement)
│   │       ├── wallet/
│   │       │   └── page.tsx            # Humo/Uzcard top-up & receipt upload
│   │       └── import/
│   │           └── page.tsx            # Smart CSV batch import
│   ├── (auth)/
│   │   ├── login/page.tsx              # Web login: Google OAuth + Email OTP
│   │   └── verify/page.tsx             # Email OTP 6-digit verification
│   ├── (admin)/
│   │   └── admin/
│   │       ├── layout.tsx              # Admin layout (protected role === 'ADMIN')
│   │       └── page.tsx                # Admin Panel: Monetization, Top-Up Approvals
│   ├── api/
│   │   ├── auth/
│   │   │   ├── [...nextauth]/route.ts  # Auth.js handler
│   │   │   ├── telegram/route.ts       # TMA initData HMAC-SHA256 validation
│   │   │   └── send-otp/route.ts       # Nodemailer 6-digit Email OTP dispatcher
│   │   ├── currency/
│   │   │   └── sync/route.ts           # CBU exchange rate sync & listing recalculation
│   │   ├── telegram/
│   │   │   └── webhook/route.ts        # grammY Telegram bot webhook handler
│   │   ├── realtime/route.ts           # Redis Pub/Sub Server-Sent Events (SSE)
│   │   ├── upload/route.ts             # Compressed WebP image upload handler
│   │   └── seller/
│   │       └── import-csv/route.ts     # Pre-filter gatekeeper & Gemini 50-row batching
│   ├── globals.css                     # TailwindCSS + Shadcn CSS variables
│   └── layout.tsx                      # RootLayout: HTML, ThemeProvider, CurrencyProvider
├── components/
│   ├── ui/                             # Shadcn UI primitives
│   ├── navbar/                         # Navbar, MobileBottomNav, CurrencyToggle
│   ├── currency/                       # CurrencyToggle, PriceDisplay
│   ├── search/                         # CarSelector, SearchBar, ListingCard
│   ├── upload/                         # ImageUploader with WebP compression
│   └── requests/                       # PartRequestModal, OfferCard
├── context/
│   ├── CurrencyContext.tsx             # React Currency Context ([UZS | USD])
│   └── TelegramContext.tsx             # TMA SDK provider
├── lib/
│   ├── prisma.ts                       # PrismaClient singleton with BigInt serializer
│   ├── auth.ts                         # Auth.js NextAuth configuration
│   ├── telegram-auth.ts                # HMAC-SHA256 initData cryptographic verification
│   ├── telegram-bot.ts                 # grammY bot instance & message dispatchers
│   ├── currency.ts                     # CBU API fetcher & rate recalculation
│   ├── monetization.ts                 # Fee calculations & quota checks
│   ├── meilisearch.ts                  # Meilisearch client & synonym configuration
│   ├── redis.ts                        # Redis Pub/Sub client with EventEmitter fallback
│   ├── csv-importer.ts                 # CSV pre-filter & Gemini 50-row batching
│   └── storage.ts                      # Image storage (S3 / local volume fallback)
├── prisma/
│   ├── schema.prisma                   # Complete PostgreSQL 16 schema
│   └── seed.ts                         # Database seed for catalog & SystemConfig
└── tests/                              # Comprehensive test suite (Tiers 1-5)
```

---

## Interface Contracts

### 1. `CurrencyContext` ↔ UI Components
- State: `currency: 'UZS' | 'USD'`
- Actions: `setCurrency(currency: 'UZS' | 'USD')`, `toggleCurrency()`
- Props for `<PriceDisplay />`: `{ priceUzs: number | Decimal, priceUsd: number | Decimal, showSecondary?: boolean, className?: string }`
- Zero page reload: All switching handled entirely via React state, backed by `localStorage.setItem('avtopoisk_currency', ...)` and `document.cookie = 'NEXT_CURRENCY=...'`.

### 2. `telegram-auth.ts` ↔ API `/api/auth/telegram`
- Function: `verifyTelegramInitData(initData: string, botToken: string): { valid: boolean; user?: TelegramUser; error?: string }`
- Cryptographic algorithm: `secret_key = HMAC_SHA256('WebAppData', botToken)`, `hash = HMAC_SHA256(secret_key, data_check_string)`. Constant-time comparison.
- Expiration check: Rejects `auth_date` older than 86,400s (24h).
- BigInt serialization: Converts `user.telegramId` to `String` in JSON outputs.

### 3. `currency.ts` ↔ `/api/currency/sync` ↔ `SystemConfig`
- Function: `fetchCbuRate(): Promise<number>`
  * Endpoint: `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/`
  * Parsing: `parseFloat(item.Rate)` with 5s timeout and fallback to existing DB rate.
- Function: `recalculateListingPrices(rate: number, tx?: PrismaClient): Promise<{ updatedCount: number }>`
  * Base currency logic: Recalculates secondary currency without rounding drift.

### 4. `monetization.ts` ↔ Seller Listing Creation
- Function: `calculateListingFee(sellerId: string, priceUzs: number): Promise<{ isFree: boolean; feeUzs: number; currentBalance: number; canPublish: boolean }>`
  * Checks: `freeQuotaUsed < SystemConfig.freeListingLimit` -> Free (0 UZS).
  * If exceeded: `chargeMode === 'FREE'` (0 UZS), `FIXED_FEE` (`SystemConfig.fixedFeeAmount`), `PERCENTAGE` (`priceUzs * percentageRate / 100`).
  * If `walletBalance < feeUzs` -> status saved as `DRAFT`, `canPublish: false`.

### 5. `csv-importer.ts` ↔ `/api/seller/import-csv`
- Function: `preFilterCsvRows(rows: RawCsvRow[]): { validRows: ValidCsvRow[]; rejectedRows: RejectedCsvRow[] }`
  * Rule: Drop any row missing `Part Name` or `Price` (or Price <= 0).
- Function: `batchNormalizeWithGemini(validRows: ValidCsvRow[]): Promise<NormalizedPart[]>`
  * Batching: Chunks `validRows` into slices of max 50 rows per Gemini prompt.
  * Fallback: If `GEMINI_API_KEY` is missing or throttled, invokes rule-based regex normalizer.

### 6. `redis.ts` ↔ `/api/realtime` ↔ Telegram Bot
- Channel: `avtopoisk:realtime:events`
- SSE Endpoint: `GET /api/realtime` (Headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`, `X-Accel-Buffering: no`).
- Telegram Dispatch: `broadcastPartRequest(partRequest, matchingSellerTelegramIds)` sends Telegram message with WebApp inline button `"💰 Narx taklif qilish (Mini App)"`.
