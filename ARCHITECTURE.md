# AVTOPOISK — SYSTEM ARCHITECTURE & CODING RULES

## 1. Project Overview
AvtoPoisk is a hybrid auto-parts marketplace for Uzbekistan combining a Responsive Web App, Telegram Mini App (TMA), Telegram Bot, and Admin Panel in a unified codebase.

## 2. Strict Tech Stack
- **Framework:** Next.js 15 (App Router, TypeScript, Server Actions + API Routes)
- **Styling:** TailwindCSS + Shadcn/UI + Lucide Icons (Mobile-first design for TMA)
- **Database:** PostgreSQL 16 + Prisma ORM
- **Search Engine:** Meilisearch (instant fuzzy search + Uzbek/Russian/Cyrillic/Latin synonyms)
- **Real-time & Queue:** Redis (Pub/Sub + Server-Sent Events (SSE) for real-time notifications)
- **Telegram Integration:** `grammy` (Telegram Bot framework) + `@twa-dev/sdk` (Mini App)
- **Image Processing:** `browser-image-compression` (Client-side WebP compression to <150KB before upload) + AWS S3 / Local Docker Volume fallback
- **AI Model:** `@google/generative-ai` (`gemini-2.5-flash`) for batch CSV/Excel normalization

## 3. Non-Negotiable Architecture Rules
1. **NO SMS AUTH:** Never implement paid SMS OTP. Use Auth.js (Google OAuth + Email OTP via Nodemailer) for Web, and cryptographic Telegram `initData` validation for Telegram Mini App.
2. **DUAL CURRENCY ENGINE:** All listings store both `priceUsd` and `priceUzs`. A background job fetches the live rate from `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/` (or Admin override) and recalculates prices. Users can toggle `[UZS | USD]` globally in the UI without page reload.
3. **MANUAL WALLET TOP-UP (NO LLC/MCHJ REQUIRED):** Sellers top up their internal wallet by transferring to an admin bank card (Humo/Uzcard) and uploading a receipt screenshot (`TopUpRequest`). Admin approves it in `/admin`, which credits `User.walletBalance` in real-time.
4. **DYNAMIC MONETIZATION:** Controlled via `SystemConfig` table in `/admin`. Supports:
   - `freeListingLimit` (e.g., first 20 listings free)
   - `chargeMode`: `FREE` | `FIXED_FEE` (UZS per listing) | `PERCENTAGE` (% of part price)
5. **SMART CSV IMPORT:** Filter out any Excel/CSV row missing `Part Name` or `Price` BEFORE calling AI. Batch valid rows (50 per request) to Gemini Flash to extract `brand`, `model`, `oemNumber`, `condition`, and `normalizedTitle`.
6. **REAL-TIME HYBRID REQUESTS:** When a buyer submits a `PartRequest`, broadcast it immediately to matching sellers via Telegram Bot (with Inline Button "Borda bor / Narx berish") AND push real-time updates to the buyer's browser via Server-Sent Events (`/api/realtime`).


## 2. We are moving to Phase 2: Zero-Cost Authentication (Web + Telegram Mini App) and Dual-Currency Engine.

1. Authentication (`src/lib/auth.ts`):
   - Implement Auth.js (NextAuth v5) supporting Google OAuth and Email 6-digit OTP (using Nodemailer with a console fallback in dev mode so we can test immediately without paying).
   - Implement a custom Telegram Mini App (TMA) authentication endpoint (`/api/auth/telegram`) that validates `window.Telegram.WebApp.initData` using HMAC-SHA256 and `TELEGRAM_BOT_TOKEN`. If valid, automatically create/login the `User` and set session.
   - Add role switcher in profile so a user can become a `SELLER` by providing their phone number, region, and selecting which Car Brands they sell parts for (`specializationBrands`).
2. Currency Engine (`src/lib/currency.ts` & `src/context/CurrencyContext.tsx`):
   - Create an API route `/api/currency/sync` that fetches the live USD rate from `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/` (unless `SystemConfig.manualRateOverride` is true), updates `SystemConfig.usdToUzsRate`, and runs a bulk SQL update recalculating `priceUzs` and `priceUsd` on active `Listing` records.
   - Create a global React `CurrencyProvider` with a sleek `[ UZS | USD ]` toggle in the top Navbar. All price components (`<PriceDisplay priceUzs={...} priceUsd={...} />`) must reactively switch between UZS and USD across the entire app.

   
   
3. We are moving to Phase 3: Meilisearch Engine, VIN/Car Selector, and Buyer Search UI.

1. Meilisearch Setup (`src/lib/meilisearch.ts`):
   - Configure the `listings` index with searchable attributes (`title`, `normalizedTitle`, `oemNumber`, `carBrands`, `carModels`) and filterable attributes (`carModelIds`, `condition`, `region`, `priceUzs`, `priceUsd`, `status`).
   - Pre-load a comprehensive Uzbek/Russian/Cyrillic/Latin auto-part synonym dictionary into Meilisearch (e.g., kolodka <-> kalodka <-> nakladka <-> колодки; fara <-> optika <-> фара; amortizator <-> stoyka <-> амортизатор; kapot <-> капот; bamper <-> bufer <-> бампер; svecha <-> sham <-> свечи; filtr <-> фильтр).
2. VIN & Car Selector (`src/components/search/CarSelector.tsx`):
   - Allow buyers to either type a 17-character VIN code (match prefix against `CarModel.vinPrefixes` + decode year) OR select Brand -> Model -> Year from dropdowns.
3. Buyer Homepage & Search Results (`src/app/page.tsx`):
   - Build a fast, mobile-first search interface (works seamlessly in both desktop Web and Telegram Mini App).
   - Include instant autocomplete (<30ms via Meilisearch), filters (Condition: New/Used/Original/Analog, Price Range in active currency, Region), and Listing Cards showing WebP image, dual-currency price, compatible cars badge, seller rating, and "Qo'ng'iroq qilish" / "Telegramdan yozish" buttons (which increment `contactClicks`).


4.  We are moving to Phase 4: Seller Cabinet, Client-Side WebP Compression, Manual Wallet Top-up, and AI Batch CSV/Excel Import.

1. Client-Side Image Compression (`src/components/upload/ImageUploader.tsx`):
   - Use `browser-image-compression` in the browser to automatically convert and compress any uploaded photo (JPEG/PNG/HEIC) into `WebP` format (max 150KB, max 1200px width) BEFORE sending it to the server `/api/upload` endpoint (which saves to AWS S3 or local `/public/uploads` fallback).
2. Manual Wallet Top-Up (`src/app/seller/wallet/page.tsx`):
   - Display the seller's current `walletBalance`, `freeQuotaUsed / freeListingLimit`, and the Admin's Humo/Uzcard number from `SystemConfig`.
   - Allow the seller to enter a top-up amount, upload a compressed screenshot of the payment receipt, and create a `PENDING` `WalletTransaction`.
3. Single Listing Creation with Billing Enforcement (`src/app/seller/listings/new/page.tsx`):
   - Multi-select for compatible `CarModel`s (so one part can fit both Cobalt and Gentra), OEM input, condition, currency (`USD` or `UZS`), and price.
   - Before activating the listing, check `SystemConfig`: if `freeQuotaUsed >= freeListingLimit` and `chargeMode !== 'FREE'`, calculate the fee (fixed UZS or % of part price in UZS) and deduct from `walletBalance`. If insufficient balance, save as `DRAFT` and prompt to top up wallet.
4. Smart Excel/CSV Import with Gemini Flash (`src/app/api/seller/import-csv/route.ts`):
   - Accept `.xlsx` or `.csv` files using `xlsx` library.
   - STRICT FILTER: Immediately skip and log any row where Part Name OR Price is empty, 0, or non-numeric. Do NOT send invalid rows to AI.
   - Batch valid rows (up to 50 rows per prompt) to `gemini-2.5-flash` (with a rule-based regex fallback if `GEMINI_API_KEY` is missing) to extract: matched `CarModel` IDs, `oemNumber`, `condition`, and `normalizedTitle` (in both Uzbek Latin and Russian).
   - Calculate fees according to `SystemConfig`, bulk-insert into PostgreSQL, and sync with Meilisearch. Return a clear summary report (Imported count, Skipped count with reasons, Fee deducted).


5. We are moving to Phase 5: Real-Time Hybrid Part Requests (SSE) and Telegram Bot Broadcast.

1. Real-Time Notification Stream (`src/app/api/realtime/route.ts`):
   - Implement a Server-Sent Events (SSE) endpoint backed by Redis Pub/Sub (with in-memory EventEmitter fallback for single-instance Docker) so logged-in Buyers, Sellers, and Admins receive instant browser/TMA toast notifications with sound when an event occurs.
2. Buyer "Request a Part" Flow (`src/components/requests/PartRequestModal.tsx`):
   - When a buyer searches and finds 0 results (or clicks "Barcha sotuvchilarga so'rov yuborish"), let them submit a `PartRequest` (Car Model, Part Name, Condition preference, Region).
3. Seller Broadcast & Telegram Bot (`src/lib/telegram-bot.ts` & `/api/telegram/webhook`):
   - When a `PartRequest` is created:
     a) Push a real-time SSE alert to all online sellers whose `specializationBrands` match the requested car.
     b) Send a Telegram message via `grammy` bot to those sellers' `telegramId` with an Inline Button: `"💰 Narx taklif qilish (Mini App)"` or quick reply.
4. Live Offers Comparison (`src/app/requests/[id]/page.tsx`):
   - As sellers submit `RequestOffer`s (price in USD/UZS, condition, comment), the buyer's screen updates in real-time without refreshing the page, allowing them to compare offers and contact the winning seller directly.

6. We are moving to Phase 6: Super Admin Control Panel and AWS CI/CD Deployment Pipeline.

1. Admin Dashboard (`src/app/admin/page.tsx`, protected for `role === 'ADMIN'`):
   - **Monetization & Currency Control:** Live form to edit `SystemConfig` (`chargeMode`: Free / Fixed UZS / Percentage %, `freeListingLimit`, `feePerListingUzs`, `feePercentage`, `usdToUzsRate`, `manualRateOverride`, and `adminCardNumber`). Saving immediately applies new rules across the platform.
   - **Manual Top-Up Approval Queue:** List all `PENDING` `WalletTransaction` requests with receipt screenshot preview. Clicking "Tasdiqlash (Approve)" atomically increments the seller's `walletBalance`, updates transaction status, and sends a real-time notification + Telegram message to the seller.
   - **Listing Moderation & Catalog Manager:** Ability to approve/reject listings, manage users, and add new `CarModel` entries or Meilisearch synonyms.
2. Production Docker & AWS CI/CD:
   - Create a multi-stage production `Dockerfile` (Next.js standalone output) so the image is fast and lightweight.
   - Create `nginx/default.conf` for reverse proxy and SSL termination.
   - Create `.github/workflows/deploy.yml` that triggers on push to `main`, connects to AWS EC2/Lightsail via SSH (`APPLEBOY/SSH-ACTION`), pulls the latest code, runs `docker compose -f docker-compose.prod.yml up -d --build`, and executes `npx prisma migrate deploy`.