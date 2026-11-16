## 2026-11-04T19:12:02Z
You are teamwork_explorer_survey_1_repl.
Your working directory is: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_explorer_survey_1_repl/
Read the original request at: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/ORIGINAL_REQUEST.md

Mission: Survey workspace & environment reconnaissance.
CRITICAL CONSTRAINT: DO NOT run sudo or any interactive commands that prompt for passwords. Use user-level commands only.
1. Inspect the workspace /home/umarov-baxtiyor/Avto Poisk:
   - What files/directories already exist?
   - Is there an existing package.json, Next.js setup, Prisma schema, or configuration files?
   - What runtimes and tools are installed in the user environment (check `node -v`, `npm -v`, `npx -v`, `pnpm -v`, `yarn -v`, `python3 --version`, check ~/.nvm, ~/.nvm/versions/node/*, ~/.asdf, /usr/bin, /usr/local/bin)?
   - Are there any running services or available ports (PostgreSQL, Redis, Meilisearch, etc.)? Inspect `ss -tulpn` or `netstat` or check systemd/docker without sudo.
   - Are there any .env files or environment variables set?
2. Report the findings, constraints, and recommendations for project setup and tooling.
3. Write your detailed handoff report to: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_explorer_survey_1_repl/handoff.md
4. Send a message to parent (conversation ID: 33aba81e-7522-4f5f-ba60-821d6a30f571) informing that your handoff is ready.



## 2026-11-05T07:09:58Z
## 2. We are moving to Phase 2: Zero-Cost Authentication (Web + Telegram Mini App) and Dual-Currency Engine.

1. Authentication (`src/lib/auth.ts`):
   - Implement Auth.js (NextAuth v5) supporting Google OAuth and Email 6-digit OTP (using Nodemailer with a console fallback in dev mode so we can test immediately without paying).
   - Implement a custom Telegram Mini App (TMA) authentication endpoint (`/api/auth/telegram`) that validates `window.Telegram.WebApp.initData` using HMAC-SHA256 and `TELEGRAM_BOT_TOKEN`. If valid, automatically create/login the `User` and set session.
   - Add role switcher in profile so a user can become a `SELLER` by providing their phone number, region, and selecting which Car Brands they sell parts for (`specializationBrands`).
2. Currency Engine (`src/lib/currency.ts` & `src/context/CurrencyContext.tsx`):
   - Create an API route `/api/currency/sync` that fetches the live USD rate from `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/` (unless `SystemConfig.manualRateOverride` is true), updates `SystemConfig.usdToUzsRate`, and runs a bulk SQL update recalculating `priceUzs` and `priceUsd` on active `Listing` records.
   - Create a global React `CurrencyProvider` with a sleek `[ UZS | USD ]` toggle in the top Navbar. All price components (`<PriceDisplay priceUzs={...} priceUsd={...} />`) must reactively switch between UZS and USD across the entire app.


## 2026-11-05T07:29:14Z
3. We are moving to Phase 3: Meilisearch Engine, VIN/Car Selector, and Buyer Search UI.

1. Meilisearch Setup (`src/lib/meilisearch.ts`):
   - Configure the `listings` index with searchable attributes (`title`, `normalizedTitle`, `oemNumber`, `carBrands`, `carModels`) and filterable attributes (`carModelIds`, `condition`, `region`, `priceUzs`, `priceUsd`, `status`).
   - Pre-load a comprehensive Uzbek/Russian/Cyrillic/Latin auto-part synonym dictionary into Meilisearch (e.g., kolodka <-> kalodka <-> nakladka <-> колодки; fara <-> optika <-> фара; amortizator <-> stoyka <-> амортизатор; kapot <-> капот; bamper <-> bufer <-> бампер; svecha <-> sham <-> свечи; filtr <-> фильтр).
2. VIN & Car Selector (`src/components/search/CarSelector.tsx`):
   - Allow buyers to either type a 17-character VIN code (match prefix against `CarModel.vinPrefixes` + decode year) OR select Brand -> Model -> Year from dropdowns.
3. Buyer Homepage & Search Results (`src/app/page.tsx`):
   - Build a fast, mobile-first search interface (works seamlessly in both desktop Web and Telegram Mini App).
   - Include instant autocomplete (<30ms via Meilisearch), filters (Condition: New/Used/Original/Analog, Price Range in active currency, Region), and Listing Cards showing WebP image, dual-currency price, compatible cars badge, seller rating, and "Qo'ng'iroq qilish" / "Telegramdan yozish" buttons (which increment `contactClicks`).


## 2026-11-05T07:48:23Z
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


## 2026-11-05T07:55:20Z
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


## 2026-11-05T08:14:15Z
6. We are moving to Phase 6: Super Admin Control Panel and AWS CI/CD Deployment Pipeline.

1. Admin Dashboard (`src/app/admin/page.tsx`, protected for `role === 'ADMIN'`):
   - **Monetization & Currency Control:** Live form to edit `SystemConfig` (`chargeMode`: Free / Fixed UZS / Percentage %, `freeListingLimit`, `feePerListingUzs`, `feePercentage`, `usdToUzsRate`, `manualRateOverride`, and `adminCardNumber`). Saving immediately applies new rules across the platform.
   - **Manual Top-Up Approval Queue:** List all `PENDING` `WalletTransaction` requests with receipt screenshot preview. Clicking "Tasdiqlash (Approve)" atomically increments the seller's `walletBalance`, updates transaction status, and sends a real-time notification + Telegram message to the seller.
   - **Listing Moderation & Catalog Manager:** Ability to approve/reject listings, manage users, and add new `CarModel` entries or Meilisearch synonyms.
2. Production Docker & AWS CI/CD:
   - Create a multi-stage production `Dockerfile` (Next.js standalone output) so the image is fast and lightweight.
   - Create `nginx/default.conf` for reverse proxy and SSL termination.
   - Create `.github/workflows/deploy.yml` that triggers on push to `main`, connects to AWS EC2/Lightsail via SSH (`APPLEBOY/SSH-ACTION`), pulls the latest code, runs `docker compose -f docker-compose.prod.yml up -d --build`, and executes `npx prisma migrate deploy`.


## 2026-11-08T12:12:30Z
write me md file about project at the moment adn fully infromation what are done in this project fro AI RESEARCH
