# BRIEFING — 2026-11-04T18:57:30Z

## Mission
Coordinate AvtoPoisk marketplace project setup and execution via Teamwork protocol.

## 🔒 My Identity
- Archetype: sentinel
- Working directory: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/sentinel/
- Orchestrator: 33aba81e-7522-4f5f-ba60-821d6a30f571
- Victory Auditor: to be spawned on victory claim

## 🔒 Key Constraints
- No technical decisions — relay only
- Victory Audit is MANDATORY before reporting completion
- Route: General (teamwork_orchestrator)
- Tech stack: Next.js 15, TailwindCSS, Shadcn/UI, Prisma ORM, PostgreSQL 16
- Auth: Google OAuth + Nodemailer Email OTP for Web, Telegram initData for TMA. NO SMS OTP.
- Dual Currency: priceUsd + priceUzs, CBU rate fetch, UI instant toggle without reload
- Monetization: SystemConfig (freeListingLimit, chargeMode), manual Humo/Uzcard receipt upload & admin approval
- Smart CSV: Pre-filter missing name/price, batch 50 to Gemini 2.5 Flash
- Real-time: Redis Pub/Sub + SSE (/api/realtime) + Telegram Bot broadcast
- Client-side WebP compression (<150KB) via browser-image-compression

## User Context
- **Last user request**: Approved task prompt for AvtoPoisk
- **Pending clarifications**: none
- **Delivered results**: Orchestrator dispatched and execution under way

## Project Status
- **Phase**: in progress

## Victory Audit Status
- **Triggered**: no
- **Verdict**: pending
- **Retry count**: 0

## Artifact Index
- .agents/teamwork/ORIGINAL_REQUEST.md — Approved task prompt verbatim
