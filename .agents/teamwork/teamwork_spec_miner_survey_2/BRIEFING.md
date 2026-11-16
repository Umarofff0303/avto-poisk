# BRIEFING — 2026-11-04T19:10:00Z

## Mission
Spec Mining for Architecture, Database Schema, and Auth (R1, R2, R3) for Avto Poisk.

## 🔒 My Identity
- Archetype: teamwork_spec_miner
- Roles: Specification Miner, Domain Expert
- Working directory: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/
- Original parent: 33aba81e-7522-4f5f-ba60-821d6a30f571
- Milestone: Survey & Spec Mining

## 🔒 Key Constraints
- ZERO paid SMS OTP constraint (no SMS providers or endpoints; only Google OAuth & Nodemailer Email OTP).
- Telegram Mini App initData cryptographic HMAC-SHA256 validation (Telegram Bot token secret key hashing).
- Next.js 15 App Router architecture, TypeScript, TailwindCSS, Shadcn/UI, Lucide icons, mobile-first design for TMA.
- Read-only miner: Do NOT implement application code — discover and specify exhaustively.

## Current Parent
- Conversation ID: 33aba81e-7522-4f5f-ba60-821d6a30f571
- Updated: 2026-11-04T19:10:00Z

## Task Summary
- **What to build**: Exhaustive specification of Architecture, Database Schema (PostgreSQL 16 + Prisma), Auth flows (Auth.js v5 + Telegram initData HMAC), and Telegram Bot integration.
- **Success criteria**: Full enumeration of models, interfaces, auth flows, currency toggle state, API routes/actions, edge cases, and verification methods in handoff report.
- **Interface contracts**: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/ORIGINAL_REQUEST.md
- **Code layout**: Next.js 15 App Router standard structure.

## Key Decisions Made
- Specifying complete schema and auth models directly matching R1, R2, R3 in ORIGINAL_REQUEST.md.
- Mandated `BigInt` for `telegramId` in PostgreSQL/Prisma to prevent 32-bit integer overflow; specified JSON serialization conversion.
- Verified Telegram `initData` HMAC-SHA256 validation algorithm mathematically with live Python crypto script.
- Architected zero-refresh global currency state with `CurrencyContext`, localStorage/cookie persistence, and instant `<PriceDisplay />` reactivity.
- Specified complete `schema.prisma` with `User`, `Listing`, `CarBrand`, `CarModel`, `WalletTransaction`, `TopUpRequest`, `PartRequest`, `RequestOffer`, and `SystemConfig`.

## Artifact Index
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/handoff.md — Final spec mining report
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_spec_miner_survey_2/progress.md — Progress heartbeat
