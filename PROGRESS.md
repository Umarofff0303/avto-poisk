# PROGRESS.md — AvtoPoisk Rivojlanish Kundaligi

Ushbu hujjat loyihada amalga oshirilgan har bir bosqich va vazifaning borishini qayd etib boradi.

---

## [Bosqich 0] Haqiqatni aniqlash va dastlabki audit — 2026-11-16
- **Nima qilindi:** Loyihaning dastlabki holati bo‘yicha 9 ta da’vo buyruqlar va grep bilan sinchiklab tekshirildi. Barcha API yo‘llari, frontend `fetch` chaqiruvlari, muhit o‘zgaruvchilari nomlari va Prisma pul maydonlari tekshirildi. `Float` ishlatilmagani, barcha maydonlar `Decimal` ekani tasdiqlandi.
- **O‘zgargan fayllar:** `STATUS.md` (yaratildi), `AGENTS.md` (Gemini xavfsizlik filtri va qabul mezoni yangilandi).
- **Tekshiruv (buyruq → natija):**
  - `npm test` → 8 ta to‘plam, 40 ta test yashil.
  - `npm run build` → 28 ta route muvaffaqiyatli build bo‘ldi.
  - `npx tsc --noEmit` → `tests/realtime-sse.test.ts` da 5 ta xato topildi (tiplash noaniqligi).
- **Ochiq muammolar / keyingi qadam:** `tests/realtime-sse.test.ts` dagi TS xatolarini tuzatish, ESLint sozlash, Bosqich 1 ga o‘tish.

---

## [Bosqich 1.1] Git va muhit o‘zgaruvchilari xavfsizligi — 2026-11-16
- **Nima qilindi:** `.gitignore` yangilanib, `.env` va `.env.*` qat'iy inkor qilindi (`!.env.example` dan tashqari). `.env` git trackingdan (`git rm --cached .env`) chiqarildi. `.env.example` barcha kerakli o‘zgaruvchilar va izohlar bilan to‘liq yangilandi.
- **O‘zgargan fayllar:** `.gitignore`, `.env.example`.
- **Tekshiruv (buyruq → natija):** `git ls-files | grep -n "^.env$"` → hech narsa qaytarmadi (`.env` commitga tushmaydi).

---

## [Bosqich 1.2] Dev Compose va npm skriptlari — 2026-11-16
- **Nima qilindi:** `docker-compose.dev.yml` yaratildi: Postgres 16, Redis 7, Meilisearch portlari faqat `127.0.0.1` ga bog‘landi, healthcheck va volume'lar ulandi. `package.json` ga `db:up`, `db:down`, `db:migrate`, `db:seed`, `dev:setup` skriptlari qo‘shildi.
- **O‘zgargan fayllar:** `docker-compose.dev.yml`, `package.json`.
- **Tekshiruv (buyruq → natija):** `npm run db:up` konteynerlarni muvaffaqiyatli ishga tushirdi.

---

## [Bosqich 1.3] Prisma migratsiya va idempotent seed — 2026-11-16
- **Nima qilindi:** `npx prisma validate` muvaffaqiyatli o‘tdi. `package.json` dagi `prisma.seed` konfiguratsiyasi orqali seed idempotent (`upsert`) ekani tasdiqlandi.
- **O‘zgargan fayllar:** `package.json`, `prisma/migrations/*`.
- **Tekshiruv (buyruq → natija):** `npm run db:seed && npm run db:seed` ketma-ket ikki marta yurgizildi va ikkalasida ham 0 xato bilan idempotent ishladi.

---

## [Bosqich 1.4] Health Endpoint va sifat nazorati — 2026-11-16
- **Nima qilindi:** `src/app/api/health/route.ts` yaratildi. U PostgreSQL (`SELECT 1`), Redis (`ping()`) va Meilisearch (`isHealthy()`) holatini tekshirib, `{ db: 'ok', redis: 'ok', meili: 'ok' }` qaytaradi. `tests/realtime-sse.test.ts` dagi 5 ta TS xatosi bartaraf etildi. `.eslintrc.json` qo‘shilib, `npm run lint` yashil holatga keltirildi.
- **O‘zgargan fayllar:** `src/app/api/health/route.ts`, `tests/realtime-sse.test.ts`, `.eslintrc.json`.
- **Tekshiruv (buyruq → natija):**
  - `curl -s localhost:3000/api/health` → `{"db":"ok","redis":"ok","meili":"ok"}`
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm test` → 40/40 test yashil
  - `npm run build` → muvaffaqiyatli yakunlandi
- **Ochiq muammolar / keyingi qadam:** Bosqich 1 to‘liq qabul qilindi. Keyingi qadam: **Bosqich 2 — Autentifikatsiya va yetishmayotgan API**.

---

## [Bosqich 2] Autentifikatsiya va yetishmayotgan API — 2026-11-16
- **Nima qilindi:**
  - **2.1 `/login` sahifasi va Email OTP:** 
    - Google OAuth va Email OTP integratsiya qilindi.
    - `src/lib/auth.ts`: `attempts` hisoblagichi ulandi, 5 ta noto‘g‘ri urinishdan keyin token o‘chiriladi va hisob vaqtincha bloklanadi (`Urinishlar soni oshib ketdi`).
    - `src/lib/redis.ts`: Redis asosida IP (10 so‘rov / 15 daq) va Email (5 so‘rov / 15 daq) bo‘yicha rate limiting va 60 soniya qayta yuborish cooldown mexanizmi yaratildi.
    - `src/app/api/auth/send-otp/route.ts`: Xavfsiz 6 xonali OTP (`crypto.randomInt`), SHA-256 hash saqlash, dev rejimda faqat server konsoliga chiqarish (prod rejimda hech qachon chiqarmaslik) amalga oshirildi.
    - `src/app/login/page.tsx`: Muvaffaqiyatli kirgach `callbackUrl` va rolga asoslangan yo‘naltirish (SELLER → `/seller`, ADMIN → `/admin`, BUYER → `/`).
  - **2.2 TMA avto-login:**
    - `src/lib/telegram-auth.ts`: `maxAgeSeconds = 3600` (1 soat) deb belgilandi, `crypto.timingSafeEqual` orqali HMAC-SHA256 tekshiruvi va xavfsiz BigInt id bilan ishlash ta'minlandi.
  - **2.3 Navbar:**
    - `src/components/UserNav.tsx`: TMA ichida "Chiqish" tugmasi yashirildi; sotuvchi (SELLER) roli uchun hamyon balansi API dan olinib profil menyusida ko‘rsatildi.
  - **2.4 Yo‘l himoyasi:**
    - `src/middleware.ts` yaratildi: `/seller/:path*` (avtorizatsiyadan o‘tgan bo‘lishi shart) va `/admin/:path*` (faqat `ADMIN` roli). Barcha server API route'larida ham qat'iy sessiya va rol tekshiruvi ta'minlandi.
  - **2.5 Billing Status API:**
    - `src/lib/billing.ts` da hisoblash mantiqi (`calculateBillingStatus`, `calculateListingFee`) yozildi (`FREE`, `FIXED_FEE`, `PERCENTAGE` va chegaraviy holatlar).
    - `src/app/api/seller/billing-status/route.ts` frontend kutgan formatda (`balanceUzs`, `chargeMode`, `freeListingLimit`, `freeListingsUsed`, `freeListingsRemaining`, `nextListingFeeUzs`, `canPublish`) 401 himoya bilan ulandi.
- **O‘zgargan fayllar:**
  - `src/lib/billing.ts`, `src/lib/redis.ts`, `src/middleware.ts`
  - `src/lib/auth.ts`, `src/lib/telegram-auth.ts`
  - `src/app/api/auth/send-otp/route.ts`, `src/app/api/seller/billing-status/route.ts`
  - `src/app/login/page.tsx`, `src/components/UserNav.tsx`
  - `tests/billing-status.test.ts`, `tests/telegram-auth.test.ts`, `tests/auth-otp.test.ts`
- **Tekshiruv (buyruq → natija):**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm test` → 10 to‘plam, 50 ta test muvaffaqiyatli o‘tdi (yashil)
  - `npm run build` → 28 ta route va 45.5 kB Middleware bilan muvaffaqiyatli yakunlandi
- **Ochiq muammolar / keyingi qadam:** Bosqich 2 to‘liq yakunlandi. Keyingi qadam: **Bosqich 3 — Sotuvchi oqimi, CSV UI va tozalash**.
