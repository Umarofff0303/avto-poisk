# AvtoPoisk (АвтоПоиск / Avto Qidiruv)

[![Live Demo](https://img.shields.io/badge/Live-13.239.85.220.nip.io-238636?style=flat-square)](https://13.239.85.220.nip.io/)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)

**AvtoPoisk** is a production-ready hybrid auto-parts marketplace for Uzbekistan combining a Responsive Web App, Telegram Mini App (TMA), Telegram Bot (`grammy`), and Super Admin Control Panel in a unified **Next.js 15 App Router** codebase.

---

## Core Architecture & Engineering Highlights

- **No-SMS Dual Authentication:** Auth.js (Google OAuth + 6-digit Email OTP via Nodemailer) for Web, and cryptographic Telegram `initData` HMAC-SHA256 validation for TMA.
- **Multi-Script Search (Meilisearch):** Automotive synonym dictionary across Uzbek Latin, Uzbek Cyrillic, Russian, and English.
- **AI Catalog Import (Gemini 2.5 Flash):** Local gatekeeper pre-filters invalid rows before batching 50-row Excel/CSV imports to `@google/generative-ai` (`gemini-2.5-flash`) with deterministic regex fallback.
- **Dual Currency Engine (`UZS | USD`):** Live CBU exchange rate sync with Admin override and instant React context switching.
- **Real-Time Buyer/Seller Flow:** Redis Pub/Sub + Server-Sent Events (`/api/realtime`) + Grammy Telegram Bot inline offer notifications.
- **Media & Storage:** Client-side WebP compression (`<150KB`) with AWS S3 / local volume fallback.

## System Topology

```text
Web Client ─────────┐
                    ├──▶ Next.js 15 App Router API ──▶ PostgreSQL 16 (Prisma)
Telegram Mini App ──┘         │            │       ├──▶ Redis (Cache & Pub/Sub)
                              │            │       ├──▶ Meilisearch
Grammy Telegram Bot ──────────┘            └───────┴──▶ AWS S3 + Gemini 2.5 Flash
```

## Quickstart

```bash
npm install
cp .env.example .env
npm run dev:setup      # Starts Postgres/Redis/Meili via Docker, runs Prisma migrate + seed
npm run search:sync    # Indexes catalog into Meilisearch
npm run dev            # Web app on http://localhost:3000
npm run bot:dev        # Separate terminal: Grammy Telegram bot
```

Health check: `curl http://localhost:3000/api/health`

## Documentation

- [docs/README.md](docs/README.md) — Full overview & feature breakdown
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Detailed system architecture
- [docs/DEPLOY.md](docs/DEPLOY.md) — Docker, Nginx, SSL & EC2 deployment guide
- [docs/TELEGRAM_SETUP.md](docs/TELEGRAM_SETUP.md) — BotFather & Telegram Mini App setup
