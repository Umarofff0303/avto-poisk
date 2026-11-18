# STATUS.md — AvtoPoisk Loyihasining Haqiqiy Holati (Bosqich 0 Auditi)

> Ushbu hujjat `AGENTS.md` dagi "Bosqich 0 — Haqiqatni aniqlash" talablari asosida tuzildi. Hech qanday taxminlarsiz, to‘g‘ridan-to‘g‘ri buyruqlar, grep va fayllarni tekshirish orqali isbotlandi.

---

## 1. Dastlabki 9 Ta Da’vo va Ularning Haqiqiy Holati

| # | Da’vo (`AGENTS.md`) | Haqiqiy Holat | Dalil (Buyruq / Fayl) |
|---|---|---|---|
| **1** | `.git` yo‘q | **Qisman to‘g‘ri (hozir mavjud):** Loyihada ilgari git bo‘lmagan, lekin dastlabki tekshiruvda `git init` qilinib, `main` branch'da 2 ta commit mavjud. | `git status`, `git log --oneline` (2 commit: `d0b2462`, `6d57fff`) |
| **2** | Baza yo‘q, `prisma/migrations` yo‘q | **Qisman to‘g‘ri (hozir faol):** Docker compose orqali Postgres 16 (5432), Redis 7 (6379), Meilisearch (7700) konteynerlari ko‘tarilgan va sog‘lom (healthy). `prisma/migrations/20261116110708_init` mavjud. `npm run seed` orqali mashinalar katalogi va namunaviy foydalanuvchilar yuklangan. | `docker ps`, `ls prisma/migrations`, `npm run seed` |
| **3** | `/login` sahifasi yo‘q, lekin `auth.ts` unga yo‘naltiradi | **Hal qilingan:** `src/app/login/page.tsx` mavjud. Google OAuth, Email OTP va TMA auto-detect komponentlari bor. | `ls -l src/app/login/page.tsx` |
| **4** | TMA avto-login frontendda ulanmagan | **Qisman hal qilingan:** `AuthProvider.tsx` da `TelegramAuthBridge` va `src/lib/auth.ts` da `telegram-initdata` Credentials provideri bor. Biroq real TMA muhitida end-to-end sinov qilinmagan. | `grep -rn "TelegramAuthBridge" src/components/providers/AuthProvider.tsx`, `src/lib/auth.ts` |
| **5** | `/api/seller/billing-status` yo‘q, lekin sahifa chaqiradi | **Hal qilingan:** `src/app/api/seller/billing-status/route.ts` yaratilgan va `src/app/seller/listings/new/page.tsx` kutayotgan maydonlarni qaytaradi. | `ls -l src/app/api/seller/billing-status/route.ts` |
| **6** | CSV import uchun UI yo‘q | **Hal qilingan:** `src/app/seller/import/page.tsx` sahifasi mavjud. | `ls -l src/app/seller/import/page.tsx` |
| **7** | Komponentlar dublikat | **Mavjud muammo:** Modulli papkalar (`search/`, `upload/`, `listings/`, `requests/`, `ui/`) yaratilgan, biroq `src/components/` ildizida hali ham 5 ta re-export fayli turibdi (`CarSelector.tsx`, `ImageUploader.tsx`, `ListingCard.tsx`, `PartRequestModal.tsx`, `PriceDisplay.tsx`). 3.5 vazifasida bular to‘liq tozalanib, importlar to‘g‘rilanishi kerak. | `find src/components -type f \| sort` (13 ta fayl) |
| **8** | `.env` kalitlari placeholder | **To‘g‘ri:** Tashqi xizmatlar (`TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, SMTP) placeholder holatida. Baza va Redis lokal ulanishlari to‘g‘ri sozlangan. | `.env` tekshirildi (maxfiy qiymatlar chop etilmaydi) |
| **9** | 40 test o‘tadi, build o‘tadi | **Qisman to‘g‘ri:** <br>• `npm test`: 8 ta fayl, 40/40 test muvaffaqiyatli o‘tdi.<br>• `npm run build`: 28 ta route muvaffaqiyatli build bo‘ldi.<br>• **Lekin:** `npx tsc --noEmit` buyrug‘i `tests/realtime-sse.test.ts` dagi 5 ta TypeScript xatosi tufayli yiqiladi. | `npm test` (0 xato), `npm run build` (0 xato), `npx tsc --noEmit` (5 xato) |

---

## 2. Asosiy Buyruqlar Natijalari

- **`node -v && npm -v && docker -v`:**
  - Node: `v20.20.2`
  - NPM: `10.8.2`
  - Docker: `Docker version 29.9.3, build 5457199`
- **`npx tsc --noEmit`:**
  - ❌ **XATO (5 ta):** `tests/realtime-sse.test.ts:30-63`: `receivedEvent` o‘zgaruvchisining tipi `never` deb topilmoqda va `.type`, `.payload`, `.targetBrands`, `.targetUserIds` maydonlarida TS2339 xatosi yuz bermoqda.
- **`npm run lint`:**
  - ⚠️ **KUTISH / SOZLANMAGAN:** ESLint konfiguratsiya fayli (`.eslintrc.json` yoki `eslint.config.mjs`) yo‘qligi sababli `next lint` interaktiv rejimda savol beradi (`How would you like to configure ESLint?`).
- **`npm test`:**
  - ✅ **O‘TDI:** 8 ta test fayli, 40 ta test yashil (0 xato).
- **`npm run build`:**
  - ✅ **O‘TDI:** Next.js 15 App Router 28 ta yo‘nalish bo‘yicha muvaffaqiyatli kompilyatsiya bo‘ldi (0 xato).

---

## 3. Mavjud API Yo‘llari vs Frontend Chaqiruvlari Solishtiruvi

### Mavjud Backend API Route'lar (27 ta):
```
/api/admin/catalog
/api/admin/config
/api/admin/listings
/api/admin/topup
/api/admin/topup/[id]
/api/auth/[...nextauth]
/api/auth/send-otp
/api/auth/telegram
/api/cars/catalog
/api/currency/sync
/api/import/csv
/api/listings
/api/listings/[id]
/api/listings/[id]/contact
/api/realtime
/api/requests
/api/requests/[id]
/api/requests/[id]/offer
/api/search
/api/seller/billing-status
/api/seller/listings
/api/seller/wallet
/api/seller/wallet/topup
/api/telegram/webhook
/api/upload
/api/user/role
/api/wallet/topup
```

### Frontend Chaqirayotgan API Endpointlar:
1. `/api/admin/config` — `src/app/admin/page.tsx`
2. `/api/admin/topup` — `src/app/admin/page.tsx`
3. `/api/admin/topup/${id}` — `src/app/admin/page.tsx`
4. `/api/admin/listings` — `src/app/admin/page.tsx`
5. `/api/admin/catalog` — `src/app/admin/page.tsx`
6. `/api/listings/${listingId}` — `src/app/listings/[id]/page.tsx`
7. `/api/listings/${listingId}/contact` — `src/app/listings/[id]/page.tsx`, `ListingCard.tsx`
8. `/api/auth/send-otp` — `src/app/login/page.tsx`
9. `/api/search` — `src/app/page.tsx`
10. `/api/requests/${requestId}` — `src/app/requests/[id]/page.tsx`
11. `/api/requests/${requestId}/offer` — `src/app/requests/[id]/page.tsx`
12. `/api/requests` — `PartRequestModal.tsx`
13. `/api/import/csv` — `src/app/seller/import/page.tsx`
14. `/api/seller/listings` — `src/app/seller/listings/new/page.tsx`
15. `/api/cars/catalog` — `src/app/seller/listings/new/page.tsx`, `CarSelector.tsx`
16. `/api/seller/billing-status` — `src/app/seller/listings/new/page.tsx`
17. `/api/seller/wallet` — `src/app/seller/wallet/page.tsx`
18. `/api/seller/wallet/topup` — `src/app/seller/wallet/page.tsx`
19. `/api/upload` — `ImageUploader.tsx`
20. `/api/realtime` (SSE) — `src/app/requests/[id]/page.tsx`

### Yetishmayotgan / Mos KELMAYOTGAN Endpointlar:
1. **`/api/health` mavjud emas:** `AGENTS.md` 1.4 bandida `GET /api/health` talab qilingan, ammo bu route hali yo‘q.
2. **SSE endpointi nomlanishi:** `AGENTS.md` 4.4 bandida `/api/requests/[id]/stream` ko‘rsatilgan, ammo kodda u umumiy `/api/realtime` sifatida yaratilgan.
3. **Foydalanilmayotgan (Orphan) API yo‘llari:**
   - `/api/user/role` (hech qaysi sahifa to‘g‘ridan-to‘g‘ri chaqirmayapti).
   - `/api/wallet/topup` (sotuvchi sahifasi `/api/seller/wallet/topup` ni chaqirmoqda, ildizdagi dublikat).

---

## 4. Prisma Sxemasi va Pul Maydonlari Auditi

Barcha asosiy modellar va ularning maydonlari tekshirildi:

| Model | Maqsadi | Pul Maydonlari va Turlari | Izoh / Xavf |
|---|---|---|---|
| `User` | Foydalanuvchilar | `walletBalance: Decimal(14, 2)` | ✅ Xavfsiz (`Decimal`). `Float` ishlatilmagan. |
| `Listing` | Ehtiyot qism e'lonlari | `priceUsd: Decimal(12, 2)`, `priceUzs: Decimal(14, 2)` | ✅ Xavfsiz (`Decimal`). |
| `RequestOffer` | Sotuvchilar narx taklifi | `priceUsd: Decimal(12, 2)`, `priceUzs: Decimal(14, 2)` | ✅ Xavfsiz (`Decimal`). Model nomi `RequestOffer` (Offer emas). |
| `TopUpRequest` | To‘lov cheklari | `amount: Decimal(14, 2)` | ✅ Xavfsiz (`Decimal`). |
| `WalletTransaction` | Hamyon operatsiyalari | `amount: Decimal(14, 2)`, `balanceAfter: Decimal(14, 2)` | ✅ Xavfsiz (`Decimal`). |
| `SystemConfig` | Tizim sozlamalari | `fixedFeeAmount: Decimal(14, 2)`, `percentageRate: Decimal(5, 2)`, `usdToUzsRate: Decimal(10, 2)` | ✅ Xavfsiz (`Decimal`). Model nomi `SystemConfig` (Settings emas). |
| `PartRequest` | Detal so‘rovlari | Pul maydoni yo‘q (`year: Int?`) | ✅ Xavfsiz. |

> 📌 **Xulosa:** Pul maydonlari uchun **`Float` umuman ishlatilmagan**. Barcha moliyaviy qiymatlar PostgreSQL darajasida aniq `Decimal` (numeric) turlarida belgilangan. Hech qanday tur konvertatsiyasi talab etilmaydi.

---

## 5. Topilgan Qo‘shimcha Muammolar va Kamchiliklar

1. **`npx tsc --noEmit` dagi xato:** `tests/realtime-sse.test.ts` faylida `receivedEvent` o‘zgaruvchisi `let receivedEvent: RealtimeEvent | null = null;` deb aniq tiplash o‘rniga shunchaki `let receivedEvent;` (yoki noto‘g‘ri infer qilingan) qoldirilgan. Natijada TypeScript uni `never` deb baholab, 5 ta xato bermoqda.
2. **ESLint sozlamalari yo‘q:** `npm run lint` ishga tushirilganda terminal interaktiv so‘rovda to‘xtab qoladi. Unga `.eslintrc.json` qo‘shilishi shart.
3. **Skriptlar papkasi yo‘q:** `AGENTS.md` 4-bosqich va 5-bosqichda talab qilinadigan `scripts/` papkasi (`bot-dev.ts`, `meili-sync.ts`, `set-webhook.ts`) mavjud emas.
4. **`package.json` dagi dev skriptlari:** `AGENTS.md` 1.2 da ko‘rsatilgan `db:up`, `db:down`, `db:migrate`, `db:seed`, `dev:setup` nomlari o‘rniga hozir `prisma:migrate`, `seed` nomlari turibdi.
5. **`.env` fayli commit holati:** `.env` fayli oldingi qadamda kompyuterda lokal ravishda commit qilingan edi. `AGENTS.md` qoidasiga ko‘ra, `.env` git trackingdan chiqarilishi (`git rm --cached .env`) va `.gitignore` da qat'iy saqlanishi kerak.
