# Original User Request

## Initial Request — 2026-11-04T18:56:59Z

Build AvtoPoisk, a production-ready hybrid auto-parts marketplace for Uzbekistan combining a Responsive Web App, Telegram Mini App (TMA), Telegram Bot, and Admin Panel in a unified codebase.

Working directory: /home/umarov-baxtiyor/Avto Poisk
Integrity mode: development

## Requirements

### R1. Unified Application Architecture & UI
Build the unified AvtoPoisk application using Next.js 15 (App Router, TypeScript, Server Actions + API Routes) styled with TailwindCSS, Shadcn/UI, and Lucide Icons with a mobile-first design for the Telegram Mini App (TMA). Support a global currency toggle `[UZS | USD]` across the UI that updates price displays instantly without page reload.

### R2. Database Schema & Data Models
Implement PostgreSQL 16 schema and Prisma ORM models covering Users, Listings (storing both `priceUsd` and `priceUzs`), Wallets, TopUpRequests, PartRequests, and dynamic SystemConfig (`freeListingLimit`, `chargeMode`: `FREE` | `FIXED_FEE` | `PERCENTAGE`).

### R3. Authentication & Telegram Bot Integration
Implement Auth.js (Google OAuth and Email OTP via Nodemailer) for Web, and cryptographic Telegram `initData` validation for the Telegram Mini App. Never implement paid SMS OTP. Implement Telegram Bot integration using `grammy` and `@twa-dev/sdk` for Mini App interactions.

### R4. Dual Currency Engine & Dynamic Monetization
Implement a background job fetching live exchange rates from `https://cbu.uz/oz/arkhiv-kursov-valyut/json/USD/` (or Admin override) and recalculating prices. Implement dynamic monetization configured via `SystemConfig` in `/admin` enforcing `freeListingLimit` and `chargeMode` (`FREE`, `FIXED_FEE`, `PERCENTAGE`). Support manual wallet top-ups via Humo/Uzcard receipt upload (`TopUpRequest`) and real-time admin approval in `/admin` crediting `User.walletBalance`.

### R5. Search, Real-Time Messaging & Smart CSV Import
Integrate Meilisearch for fuzzy search supporting Uzbek, Russian, Cyrillic, and Latin synonyms. Implement Redis Pub/Sub + Server-Sent Events (`/api/realtime`) so buyer `PartRequest` submissions broadcast immediately to matching sellers via Telegram Bot (with Inline Button "Borda bor / Narx berish") and push live updates to the buyer's browser. Implement CSV/Excel import filtering out rows missing `Part Name` or `Price` before batching valid rows (50 per request) to Gemini 2.5 Flash (`@google/generative-ai`) to extract `brand`, `model`, `oemNumber`, `condition`, and `normalizedTitle`. Implement client-side WebP compression (<150KB) using `browser-image-compression` before image uploads (AWS S3 or local volume fallback).

## Acceptance Criteria

### Platform & Authentication
- [ ] Unified Next.js 15 App Router codebase runs with TypeScript, TailwindCSS, Shadcn/UI, and Prisma ORM.
- [ ] No paid SMS OTP service or endpoints exist in the codebase.
- [ ] Web users can authenticate via Google OAuth or Nodemailer Email OTP; Telegram Mini App validates cryptographic `initData`.

### Currency & Monetization
- [ ] Listings persist both `priceUsd` and `priceUzs`.
- [ ] Exchange rate updater fetches from the CBU API endpoint and recalculates listing rates (with admin override support).
- [ ] Global `[UZS | USD]` switch changes displayed listing prices across the UI without full page refresh.
- [ ] Seller receipt upload creates `TopUpRequest`; approving it in `/admin` credits the seller's wallet balance.
- [ ] Listing creation enforces monetization rules set in `SystemConfig` (`freeListingLimit` and `chargeMode`).

### Search, Real-Time & CSV Pipeline
- [ ] Meilisearch index is configured with synonym mappings across Uzbek, Russian, Latin, and Cyrillic scripts.
- [ ] Submitting a `PartRequest` publishes to Redis Pub/Sub, streams SSE events on `/api/realtime`, and dispatches Telegram bot messages with seller action buttons.
- [ ] CSV/Excel processing filters invalid rows (missing part name or price) before calling Gemini Flash in 50-row batches for attribute extraction.
- [ ] Client image upload flow compresses images to WebP under 150KB before storage upload.

### Verification Suite
- [ ] Automated test suite runs and passes, including:
  - Schema and model validation tests.
  - Auth route tests (Google OAuth, Email OTP, and Telegram `initData` validation).
  - Dual currency calculation and CBU rate parsing tests.
  - CSV pre-filter logic validation tests.
  - API routes and SSE endpoint tests.
