## 2026-11-04T18:59:25Z
You are teamwork_spec_miner_survey_2.
Your working directory is: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/
Read the original request at: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/ORIGINAL_REQUEST.md

Mission: Spec Mining for Architecture, Database Schema, and Auth (R1, R2, R3).
1. Thoroughly analyze requirements R1, R2, R3 and acceptance criteria:
   - Next.js 15 App Router architecture, TypeScript, TailwindCSS, Shadcn/UI, Lucide icons, mobile-first design for TMA.
   - Global currency toggle [UZS | USD] without full page refresh (state management approach, currency context/provider).
   - PostgreSQL 16 schema and Prisma ORM models:
     * User (roles: BUYER, SELLER, ADMIN; telegramId, email, name, etc.)
     * Listing (title, description, priceUsd, priceUzs, images, category, condition, sellerId, oemNumber, etc.)
     * Wallet & TopUpRequest (Humo/Uzcard receipts, status: PENDING, APPROVED, REJECTED, amount, transaction refs)
     * PartRequest (buyerId, partName, carModel, year, description, status: OPEN, CLOSED, matching sellers)
     * SystemConfig (singleton/key-value, freeListingLimit: Int, chargeMode: FREE | FIXED_FEE | PERCENTAGE, fixedFeeAmount, percentageRate, usdToUzsRate, rateUpdatedAt, manualOverride: Boolean)
   - Authentication specification:
     * Auth.js (NextAuth v5 beta) with Google OAuth and Nodemailer Email OTP.
     * ZERO paid SMS OTP constraint (verify no SMS providers or endpoints).
     * Telegram Mini App initData cryptographic HMAC-SHA256 validation (Telegram Bot token secret key hashing).
   - Telegram Bot specification:
     * grammy bot integration, webhook vs polling, interaction with @twa-dev/sdk in TMA.
2. Produce an exhaustive specification covering data models, API endpoints, auth flows, and validation rules.
3. Write your detailed handoff report to: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/handoff.md
4. Send a message to parent (conversation ID: 33aba81e-7522-4f5f-ba60-821d6a30f571) informing that your handoff is ready.
