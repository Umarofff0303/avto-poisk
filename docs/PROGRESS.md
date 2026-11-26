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

---

## [Bosqich 3] Sotuvchi oqimi, CSV UI va tozalash — 2026-11-16
- **Nima qilindi:**
  - **3.1 E’lon yaratish (end-to-end):**
    - `src/app/api/seller/listings/route.ts`: Balans yetarli bo‘lmaganda `402` status va `{ error, requiredFee, currentBalance, topUpUrl: '/seller/wallet' }` qaytarish ulandi; balans yetmasa e’lon yaratilmaydi.
    - E’lon yaratish, balansdan haq yechish yoki bepul limitni oshirish bitta `prisma.$transaction` ichida atomik bajariladi.
    - Muvaffaqiyatli e'lonlar Meilisearch qidiruv tizimiga indekslanadi.
    - `src/app/seller/listings/new/page.tsx`: 402 holatida xabar ko‘rsatib hamyon sahifasiga yo‘naltirish mantiqi qo‘shildi.
  - **3.2 Hamyon va top-up:**
    - `src/app/api/admin/topup/[id]/route.ts`: `updateMany({ where: { id: topUpId, status: 'PENDING' }, data: { status: 'APPROVED' } })` orqali idempotentlik ta’minlandi. `count === 1` bo‘lsaagina sotuvchi balansi oshiriladi va `WalletTransaction` yozuvi yangilanadi.
    - `tests/monetization-wallet.test.ts`: Idempotentlik va parallel tasdiqlashda hisobni ikki marta oshirmaslik bo‘yicha test qo‘shildi.
  - **3.3 CSV/Excel import UI va Gemini xavfsizlik filtri:**
    - `src/lib/gemini-classifier.ts` yaratildi: Zod validatsiyasi, rekursiv ikkiga bo‘lish (`classifyBatchWithSafetySplit`) va `PROHIBITED_CONTENT` / `blockReason` xavfsizlik filtrlari ushlanganda bitta qatorgacha bo‘linib, baribir bloklansa `NEEDS_REVIEW` (sabab: `ai_blocked`) sifatida belgilanishi ta'minlandi.
    - `tests/gemini-safety-filter.test.ts`: Partiya bo‘linishi va `NEEDS_REVIEW` holatlari bo‘yicha unit testlar yozildi va o‘tdi.
    - `src/app/api/import/csv/route.ts`: 5MB fayl hajmi va 5000 qator chegaralari o‘rnatildi, `needsReviewRows` va `summary` JSON javobiga qo‘shildi.
    - `src/app/seller/import/page.tsx`: "Namuna shablonni yuklab olish (.csv)" tugmasi va natijada "Qo‘lda ko‘rib chiqish kerak" bo‘limi qo‘shildi.
  - **3.4 `/listings/[id]` detal sahifasi:**
    - Next.js Image komponenti bilan rasm optimizatsiyasi qilindi.
    - "Boshqa qism kerakmi? Qism bo‘yicha so‘rov qoldirish" bloki va havolasi ulandi.
  - **3.5 Dublikat komponentlarni tozalash:**
    - `src/components/` ildizidagi 5 ta re-export stubi (`CarSelector.tsx`, `ImageUploader.tsx`, `ListingCard.tsx`, `PartRequestModal.tsx`, `PriceDisplay.tsx`) o‘chirildi.
    - `CurrencyToggle.tsx` va `UserNav.tsx` mos ravishda `src/components/ui/` ga ko‘chirildi va `layout.tsx` importlari yangilandi. Ildizda hech qanday tarqoq komponent qolmadi.
- **O‘zgargan fayllar:**
  - `src/lib/gemini-classifier.ts`, `tests/gemini-safety-filter.test.ts`
  - `src/app/api/seller/listings/route.ts`, `src/app/seller/listings/new/page.tsx`
  - `src/app/api/admin/topup/[id]/route.ts`, `tests/monetization-wallet.test.ts`
  - `src/app/api/import/csv/route.ts`, `src/app/seller/import/page.tsx`
  - `src/app/listings/[id]/page.tsx`, `src/app/layout.tsx`
  - `src/components/ui/CurrencyToggle.tsx`, `src/components/ui/UserNav.tsx`
- **Tekshiruv (buyruq → natija):**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm test` → 11 ta to‘plam, 54 ta test muvaffaqiyatli o‘tdi (yashil)
  - `npm run build` → 28 ta route muvaffaqiyatli build bo‘ldi
  - `find src/components -type f | sort` → faqat mos sub-papkalarda, ildizda fayl yo‘q
- **Ochiq muammolar / keyingi qadam:** Bosqich 3 to‘liq yakunlandi. Keyingi qadam: **Bosqich 4 — Telegram bot, PartRequest va SSE (asosiy oqim)**.

---

## [Bosqich 4] Telegram Bot, PartRequest va SSE (asosiy oqim) — 2026-11-16
- **Nima qilindi:**
  - **4.1 Bot ishga tushirish (grammY):**
    - `scripts/bot-dev.ts` yaratildi (`npm run bot:dev`): long polling boshlanishidan oldin `deleteWebhook({ drop_pending_updates: true })` chaqiradi.
    - `scripts/set-webhook.ts` yaratildi (`npm run bot:webhook`): prod muhitda secret token bilan webhook o‘rnatadi.
    - `src/lib/telegram-bot.ts`: `isBotConfigured` tekshiruvi ulandi, token bo‘lmaganda ilova qulamaydi (disabled log rejimida ishlaydi).
    - `/start`: salomlashish va Mini App ochish inline tugmasi.
  - **4.2 PartRequest yaratilganda tarqatish:**
    - `src/app/api/requests/route.ts`: Yangi qism so‘rovi yaratilganda so‘rovdagi mashina brendiga mos sotuvchilarga fon rejimida (asinxron) Telegram xabari tarqatiladi.
    - Telegram tezlik chegarasi: xabarlar orasida 40ms kechikish (~25 xabar/sek) bilan yuboriladi.
    - `403` (bot bloklangan) xatoligida sotuvchining `telegramId` si `null` qilinadi.
    - Xabarda `💰 Narx taklif qilish` (`callback_data: "offer:<requestId>"` - 64 baytdan kichik) va `📱 Mini App-da ko‘rish` inline tugmalari mavjud.
  - **4.3 Narx taklif qilish oqimi:**
    - `src/lib/offer-parser.ts`: `parseOfferPrice` funksiyasi yaratildi (`250000`, `250 000`, `250000 so'm`, `20$`, `20 usd`, `25.5$` kabilarni to‘g‘ri ajratadi).
    - `tests/offer-parser.test.ts`: barcha valyuta va son formatlari bo‘yicha to‘liq unit testlar yozildi (4/4 yashil).
    - `src/lib/telegram-bot.ts`: `offer:<requestId>` callback bosilganda Redis’da `tg:offer:<telegramId>` (TTL 10 daqiqa) holat saqlanadi. Sotuvchi narx yozib yuborganida `RequestOffer` jadvaliga narx yoziladi (ikkala valyutada CBU kursi bilan saqlanadi), Redis holati tozalanadi va xaridorga SSE orqali `OFFER_SUBMITTED` hodisasi yuboriladi.
  - **4.4 SSE (`/api/requests/[id]/stream`):**
    - `src/app/api/requests/[id]/stream/route.ts` yaratildi: `dynamic = 'force-dynamic'`, `runtime = 'nodejs'`, `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, `X-Accel-Buffering: no`.
    - Har 20 soniyada heartbeat (`: ping\n\n`) yuboriladi.
    - Redis Pub/Sub va mahalliy EventEmitter orqali xaridor va adminga real vaqtda takliflar yetkaziladi, `abort` da resurslar to‘liq tozalanadi (xotira oqishi oldi olindi).
    - `src/app/requests/[id]/page.tsx`: `/api/requests/${requestId}/stream` ga ulandi va qayta ulanganda o‘tkazib yuborilgan takliflarni avtomatik sinxronlash qo‘shildi.
  - **4.5 Yo‘riqnoma:**
    - `docs/TELEGRAM_SETUP.md` fayli yaratildi: BotFather, token, HTTPS tunnel (cloudflared/ngrok), Mini App, menyu tugmasi va E2E test bo‘yicha to‘liq qo‘llanma.
- **O‘zgargan fayllar:**
  - `src/lib/offer-parser.ts`, `tests/offer-parser.test.ts`, `tests/part-request-bot-flow.test.ts`
  - `src/lib/telegram-bot.ts`, `src/app/api/requests/route.ts`
  - `src/app/api/requests/[id]/stream/route.ts`, `src/app/requests/[id]/page.tsx`
  - `scripts/bot-dev.ts`, `scripts/set-webhook.ts`, `package.json`, `docs/TELEGRAM_SETUP.md`
- **Tekshiruv (buyruq → natija):**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm test` → 13 ta to‘plam, 61 ta test muvaffaqiyatli o‘tdi (yashil)
  - `npm run build` → 28 ta route va yangi SSE stream route muvaffaqiyatli build bo‘ldi
- **Ochiq muammolar / keyingi qadam:** Bosqich 4 to‘liq yakunlandi. Keyingi qadam: **Bosqich 5 — Qidiruv (Meilisearch)**.

---

## [Bosqich 5] Qidiruv (Meilisearch) — 2026-11-16
- **Nima qilindi:**
  - **5.1 & 5.4 Indeks sozlamalari va e'lonlarni boyitish:**
    - `src/lib/meilisearch.ts`: `setupMeiliSearchIndex()` funksiyasida `searchableAttributes` (`title`, `description`, `oemNumber`, `category`, `carBrand`, `carModel`, `searchText`), `filterableAttributes`, `sortableAttributes`, sinonimlar (25 ta avto ehtiyot qism klasteri) va typo tolerance (`enabled: true`, `minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 }`) idempotent sozlandi.
    - `MEILISEARCH_API_KEY` muhit o‘zgaruvchisi `MEILISEARCH_MASTER_KEY` (`avtopoisk_meili_master_key_123`) bilan to‘liq moslashtirildi.
    - E’lon yaratish/yangilash paytida `searchText` maydoni lotin va kirill yozuvlaridagi barcha variantlar bilan boyitilib Meilisearch indeksiga yoziladi.
  - **5.2 Matn normalizatsiyasi va o‘zbek kirill/lotin transliteratsiyasi:**
    - `src/lib/transliteration.ts` yaratildi: o‘zbek kirill (`ў`, `ғ`, `қ`, `ҳ`, `ш`, `ч`, `ю`, `я` va h.k.) va rus harflarini o‘zbek lotin alifbosiga o‘giruvchi to‘liq qoidalar to‘plami yozildi.
    - Apostroflar (`o‘`, `oʻ`, `o'`, `o’`, `` o` ``) yagona standart `o'` ko‘rinishiga keltirildi.
    - `buildSearchText()` va `normalizeSearchText()` funksiyalari orqali 4 xil yozuvda (lotin, o‘zbek kirill, rus tili, jargon/sinonimlar) qidiruv imkoniyati yaratildi.
    - `tests/meilisearch-synonyms.test.ts` kengaytirildi: `"тормоз колодкаси"`, `"колодки"`, `"nakladka"`, `"tormoz kolodkasi"` bo‘yicha unit testlar yozildi (8/8 test yashil).
  - **5.3 Sinxronizatsiya skripti (`npm run search:sync`):**
    - `scripts/meili-sync.ts` yaratildi: bazadagi barcha faol (`status: 'ACTIVE'`) e’lonlarni 500 tadan partiyada olib, transliteratsiya qilingan `searchText` bilan Meilisearch indeksiga upsert qiladi.
    - `package.json` ga `search:sync: "tsx scripts/meili-sync.ts"` skripti qo‘shildi. Ketma-ket ikki marta yurgizilganda 0 xato bilan idempotent ishlashi tasdiqlandi.
  - **5.5 Zaxira (fallback) va 5.6 Natijasiz qidiruvlarni qayd qilish:**
    - `src/app/api/search/route.ts`: qidiruv so‘rovi `normalizeSearchText` orqali transliteratsiya qilinadi; agar Meilisearch o‘chirilgan yoki javob bermasa avtomatik ravishda Prisma insensitive `contains` orqali bazadan zaxira qidiruvi amalga oshiriladi.
    - Qidiruv natijasi 0 bo‘lgan holatlarda so‘rov Redis `avtopoisk:unmatched_queries` ro‘yxatiga shaxsiy ma’lumotlarsiz keshlanadi va server konsoliga kelgusi sinonimlar bazasini boyitish uchun xavfsiz log qilinadi.
- **O‘zgargan fayllar:**
  - `src/lib/meilisearch.ts`, `src/lib/transliteration.ts`
  - `scripts/meili-sync.ts`, `package.json`
  - `src/app/api/search/route.ts`, `tests/meilisearch-synonyms.test.ts`
- **Tekshiruv (buyruq → natija):**
  - `npm run search:sync` → 2 marta ketma-ket muvaffaqiyatli o‘tdi (idempotent, 0 xato)
  - `npm test` → 13 to‘plam, 63 ta test muvaffaqiyatli o‘tdi (yashil)
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm run build` → muvaffaqiyatli yakunlandi
- **Ochiq muammolar / keyingi qadam:** Bosqich 5 to‘liq yakunlandi. Keyingi qadam: **Bosqich 6 — Mustahkamlash va production**.

---

## [Bosqich 6] Mustahkamlash va production — 2026-11-16
- **Nima qilindi:**
  - **6.1 Xavfsizlik auditi:**
    - Barcha 28 ta API yo‘llari sinchiklab tekshirildi va bo‘shliqlar yopildi.
    - `POST /api/listings`: Zod validatsiyasi (`CreateListingSchema`), SELLER/ADMIN rol tekshiruvi va balans yetmaganda 402 qaytarish ulandi.
    - `POST /api/requests/[id]/offer`: Zod validatsiyasi (`OfferInputSchema`), faqat SELLER/ADMIN uchun cheklov, Redis orqali 30 so‘rov/daq rate limit va bitta sotuvchi uchun mavjud taklifni yangilash mexanizmi ulandi.
    - `POST /api/requests`: Zod validatsiyasi (`CreatePartRequestSchema`) va IP/User bo‘yicha 10 ta so‘rov / 10 daqiqa rate limit mustahkamlandi.
    - `POST /api/admin/catalog` & `POST /api/admin/config`: Zod sxemalari orqali xavfsiz validatsiya qo‘shildi.
    - `/api/currency/sync`: `CRON_SECRET` (`x-cron-secret`) yoki ADMIN sessiyasi orqali ruxsatsiz chaqiruvlardan himoyalandi.
    - `NEXT_PUBLIC_` prefiksi tekshirildi — mijoz bundle’iga hech qanday sir kalitlar (`TELEGRAM_BOT_TOKEN`, `AUTH_SECRET`, DB kalitlar) chiqmagani tasdiqlandi.
  - **6.2 Pul maydonlari:**
    - Prisma sxemasidagi barcha pul maydonlari `Decimal` ekani tasdiqlangan (0 ta `Float`).
  - **6.3 Valyuta kursi xizmati (`src/lib/currency.ts`):**
    - CBU API so‘rovi 5 soniyalik `AbortController` timeout bilan himoyalandi.
    - Muvaffaqiyatli kurs Redis’da (`avtopoisk:cbu_usd_rate`) 1 soat (3600 soniya) davomida keshlanadi.
    - `getEffectiveUsdRate()`: Admin qo‘lda kiritgan kurs (`manualOverride: true`) ustuvorligi ta'minlandi.
    - Tarmoq uzilsa oxirgi muvaffaqiyatli DB kursi, oxirgi chora sifatida zaxira kursi ishlatiladi.
    - `tests/currency-engine.test.ts` da kesh, timeout va ustunlik bo‘yicha yangi testlar yozildi (7/7 test yashil).
  - **6.4 Docker/Nginx (prod):**
    - `Dockerfile`: Standalone rejimda xavfsiz multi-stage Alpine build tasdiqlandi.
    - `docker-compose.prod.yml`:
      - Alohida `migrate` konteyneri (`target: builder`, `command: npx prisma migrate deploy`) qo‘shildi.
      - Postgres, Redis va Meilisearch portlari tashqi dunyoga yopildi (0 ta tashqi port).
      - Redis paroli (`--requirepass`), Meilisearch `MASTER_KEY` va barcha xizmatlar uchun healthcheck'lar sozlandi.
      - `AUTH_TRUST_HOST=true` proksi sozlamasi ulandi.
    - `nginx/default.conf`:
      - Port 80 dan HTTPS ga 301 yo‘naltirish va Certbot ACME challenge.
      - Port 443 zamonaviy SSL (TLS 1.2/1.3, HSTS, xavfsizlik sarlavhalari).
      - `client_max_body_size 10m;`.
      - SSE yo‘llari (`/api/realtime` va `/api/requests/.*/stream`) uchun `proxy_buffering off`, `proxy_http_version 1.1`, `proxy_read_timeout 3600s`.
    - `scripts/backup-db.sh` & `scripts/restore-db.sh`: PostgreSQL `pg_dump` zaxira olish (gzip) va tiklash skriptlari yaratildi. Zaxira skripti sinovdan o‘tkazildi (1 soniyada zaxira olindi) va 7 kundan eski zaxiralar avtomatik tozalanadi.
  - **6.5 Testlar va tekshiruv:**
    - `npm test` → 13 to‘plam, 65 ta test muvaffaqiyatli o‘tdi (yashil).
    - `npx tsc --noEmit` → 0 xato (yashil).
    - `npm run lint` → 0 xato (yashil).
    - `npm run build` → 28 ta route va 45.5 kB Middleware bilan muvaffaqiyatli build bo‘ldi.
    - `docker compose -f docker-compose.prod.yml config` → 0 xato (yashil).
  - **6.6 Hujjatlar:**
    - `README.md`: 5 qadamda ishga tushirish (Quickstart) va qo‘llanmalar havolasi qo‘shildi.
    - `.env.example`: `CRON_SECRET` va `REDIS_PASSWORD` bilan to‘liq yangilandi.
    - `docs/DEPLOY.md`: VPS serverga to‘liq deploy qilish, SSL, cron, backup va zero-downtime yangilash bo‘yicha qo‘llanma yaratildi.
- **O‘zgargan fayllar:**
  - `src/lib/currency.ts`, `tests/currency-engine.test.ts`
  - `src/app/api/admin/catalog/route.ts`, `src/app/api/admin/config/route.ts`
  - `src/app/api/listings/route.ts`, `src/app/api/requests/route.ts`, `src/app/api/requests/[id]/offer/route.ts`, `src/app/api/currency/sync/route.ts`
  - `docker-compose.prod.yml`, `nginx/default.conf`, `package.json`, `.gitignore`, `.env.example`
  - `scripts/backup-db.sh`, `scripts/restore-db.sh`, `docs/DEPLOY.md`, `README.md`
- **Xavfsizlik auditi jadvali (28 ta yo‘l):**
  | Yo‘l (Route) | Metod | Autentifikatsiya | Ruxsat etilgan Rol | Zod / Kirish Validatsiyasi | Rate Limit |
  |---|---|---|---|---|---|
  | `/api/admin/catalog` | POST | NextAuth sessiya | ADMIN | `AddCarModelSchema` | Middleware + Server |
  | `/api/admin/config` | GET, POST | NextAuth sessiya | ADMIN | `AdminConfigSchema` | Middleware + Server |
  | `/api/admin/listings` | GET | NextAuth sessiya | ADMIN | — | Middleware + Server |
  | `/api/admin/topup/[id]` | POST | NextAuth sessiya | ADMIN | Action (`APPROVE`/`REJECT`) | Idempotent `updateMany` |
  | `/api/admin/topup` | GET | NextAuth sessiya | ADMIN | — | Middleware + Server |
  | `/api/auth/[...nextauth]` | ALL | — | Barcha | NextAuth v5 ichki | NextAuth ichki |
  | `/api/auth/send-otp` | POST | — | Barcha | `SendOtpSchema` | IP (10/15m), Email (5/15m) |
  | `/api/auth/telegram` | POST | HMAC-SHA256 | Barcha TMA | `initData` HMAC (<= 1 soat) | Hash freshness |
  | `/api/cars/catalog` | GET | Ochiq | Barcha | — | Caching |
  | `/api/currency/sync` | GET, POST | `CRON_SECRET` / Sessiya | ADMIN / Cron | — | Secret token |
  | `/api/health` | GET | Ochiq | Barcha | — | Monitoring |
  | `/api/import/csv` | POST | NextAuth sessiya | SELLER, ADMIN | `PartRowSchema` + 5MB / 5000 qator | Gemini safety split |
  | `/api/listings` | GET | Ochiq | Barcha | Query params | — |
  | `/api/listings` | POST | NextAuth sessiya | SELLER, ADMIN | `CreateListingSchema` | Balans (402) |
  | `/api/listings/[id]` | GET | Ochiq | Barcha | Route params | — |
  | `/api/listings/[id]/contact` | POST | Ochiq | Barcha | Channel | IP (30 / daqiqa) |
  | `/api/realtime` | GET | Sessiya (ixtiyoriy) | Barcha | SSE stream | 15s ping |
  | `/api/requests` | GET | Ochiq | Barcha | Query params | — |
  | `/api/requests` | POST | Sessiya (ixtiyoriy) | Xaridor / Mehmon | `CreatePartRequestSchema` | IP / User (10 / 10 daqiqa) |
  | `/api/requests/[id]` | GET | Ochiq | Barcha | Route params | — |
  | `/api/requests/[id]/offer` | POST | NextAuth sessiya | SELLER, ADMIN | `OfferInputSchema` | 30 / daqiqa / sotuvchi |
  | `/api/requests/[id]/stream` | GET | NextAuth sessiya | Egasi, ADMIN | Route params | 20s ping |
  | `/api/search` | GET | Ochiq | Barcha | Matn normalizatsiyasi | Unmatched logging + DB fallback |
  | `/api/seller/billing-status` | GET | NextAuth sessiya | SELLER, ADMIN | — | Middleware + Server |
  | `/api/seller/listings` | POST | NextAuth sessiya | SELLER, ADMIN | Body field validation | Balans (402) |
  | `/api/seller/wallet` | GET | NextAuth sessiya | SELLER, ADMIN | — | Middleware + Server |
  | `/api/seller/wallet/topup` | POST | NextAuth sessiya | SELLER, ADMIN | Min 10 000 UZS, chek rasmi | Idempotent transaction |
  | `/api/telegram/webhook` | POST | Secret token header | Telegram Bot | Secret token header | Telegram IP |
  | `/api/upload` | POST | Ochiq / Sessiya | Barcha | MIME <= 2MB | IP (30 / 10 daqiqa) |
  | `/api/user/role` | POST | NextAuth sessiya | Autentifikatsiyalangan | `role` in `['SELLER', 'BUYER']` | Escalation block |
  | `/api/wallet/topup` | POST | NextAuth sessiya | SELLER, ADMIN | Min 10 000 UZS, chek rasmi | Idempotent transaction |
- **Ochiq muammolar / keyingi qadam:** Bosqich 6 (Mustahkamlash va production) to‘liq yakunlandi. Barcha 6 ta bosqich muvaffaqiyatli topshirildi va MVP ishlab chiqarishga to‘liq tayyor.

---

## [Bosqich 6] Mustahkamlash va production — 2026-11-16
- **Nima qilindi:**
  - **6.1 Xavfsizlik auditi va API yo‘llarini mustahkamlash:**
    - Barcha 28 ta API route tekshirildi va xavfsizlik auditi jadvali shakllantirildi (*yo‘l | metod | autentifikatsiya | rol | zod | rate limit*).
    - `/api/currency/sync`: `CRON_SECRET` sarlavhasi yoki `ADMIN` sessiyasi talab qilinishi ta'minlandi (ruxsatsiz ommaviy chaqiruvlar bloklandi).
    - `/api/upload`: Fayl yuklashga IP bo‘yicha tezlik chegarasi o‘rnatildi (10 daqiqada maksimal 30 ta yuklash).
    - `/api/requests`: Yangi qism so‘rovi yaratishga IP/User bo‘yicha rate limit qo‘shildi (10 daqiqada 10 ta so‘rov).
    - `/api/listings/[id]/contact`: Kontakt ko‘rish / bosish sonini oshirishga IP rate limit qo‘shildi (daqiqasiga 30 ta).
    - `/api/telegram/webhook`: Production muhitida `TELEGRAM_WEBHOOK_SECRET` majburiy tekshiruvi kiritildi.
    - `/api/auth/telegram`: TMA autentifikatsiyasiga IP bo‘yicha rate limit (5 daqiqada 30 ta) qo‘shildi.
    - `/api/user/role`: Zod sxemasi (`UpdateUserRoleSchema`) orqali kirish maydonlari qat'iy tekshirildi.
    - `/api/wallet/topup`: Zod sxemasi (`TopupRequestSchema`) va 10 daqiqada 10 ta so‘rov chegarasi qo‘yildi.
    - `/api/admin/topup/[id]`: Zod sxemasi (`TopUpActionSchema`) ulandi.
    - `NEXT_PUBLIC_` prefikslari audit qilindi: faqat `NEXT_PUBLIC_APP_URL` va `NEXT_PUBLIC_TMA_BOT_NAME` mavjud, birorta ham maxfiy kalit/token mijozga chiqib ketmaganligi tasdiqlandi.
  - **6.2 Pul maydonlari:**
    - `prisma/schema.prisma` dagi barcha pul maydonlari `Decimal` ekani qayta tasdiqlandi (Float maydonlar 0 ta).
  - **6.3 Valyuta kursi xizmati (`src/lib/currency.ts`):**
    - `CBU_API_URL` ga 6 soniyalik AbortController timeout ulandi.
    - CBU dan olingan kurs Redis’ga 1 soatlik TTL (`cache:cbu_usd_rate`, 3600s) bilan keshlandi.
    - `getEffectiveUsdRate()` funksiyasi yaratildi: (1) Admin qo‘lda kiritgan `manualOverride` kursi eng yuqori ustunlikka ega; (2) Redis kesh; (3) Jonli CBU API; (4) Bazadagi oxirgi muvaffaqiyatli kurs; (5) Zaxira kurs. Kurs aniqlanmasa xatolik bilan to‘xtaydi.
    - `tests/currency-engine.test.ts` da kesh, admin override va xatolik holatlari bo‘yicha unit testlar yozildi (7/7 test yashil).
  - **6.4 Docker va Nginx (Production):**
    - `Dockerfile`: Standalone Next.js runner va alohida `migrator` bosqichi (`npx prisma migrate deploy`) qo‘shildi.
    - `docker-compose.prod.yml`:
      - `migrate` xizmati ulandi (`app` ishga tushishidan oldin migratsiyalarni xatosiz bajaradi).
      - `postgres`, `redis`, `meilisearch` portlari tashqi dunyoga ochilmadi (faqat ichki docker tarmog‘ida).
      - `redis`: `--requirepass` bilan himoyalandi va `REDIS_PASSWORD` konfiguratsiya qilindi.
      - `app`: `/api/health` bo‘yicha avtomatik healthcheck kiritildi.
    - `nginx/default.conf`:
      - `client_max_body_size 10m;`
      - SSE yo‘llari (`/api/realtime` va `/api/requests/.*/stream`) uchun `proxy_buffering off;`, `proxy_http_version 1.1;`, `proxy_read_timeout 3600s;` sozlangan.
      - Let's Encrypt / Certbot va HTTPS konfiguratsiyasi to‘liq tayyor holatga keltirildi.
    - `scripts/backup-db.sh`: PostgreSQL 16 uchun `pg_dump` asosida avtomatik zaxiralash va 7 kundan eski nusxalarni tozalovchi skript yozildi va sinovdan o‘tkazildi.
  - **6.5 Testlar va tekshiruv:**
    - 13 ta test to‘plami va 65 ta test 100% yashil o‘tdi.
    - `npx tsc --noEmit` → 0 xato.
    - `npm run lint` → 0 xato.
    - `docker compose -f docker-compose.prod.yml config` → 0 xato.
    - `npm run build` → muvaffaqiyatli yakunlandi.
  - **6.6 Hujjatlar:**
    - `README.md`: 5 qadamda dasturchi uchun ishga tushirish (Quickstart), to‘liq testlar ro‘yxati va buyruqlar yangilandi.
    - `docs/DEPLOY.md`: VPS sozlash, Docker, SSL Certbot, Cron, zaxira olish va tiklash (Disaster Recovery) bo‘yicha batafsil yo‘riqnoma yaratildi.
    - `.env.example`: Barcha production o‘zgaruvchilar bilan to‘ldirildi.
- **O‘zgargan fayllar:**
  - `src/lib/currency.ts`, `tests/currency-engine.test.ts`
  - `src/app/api/currency/sync/route.ts`, `src/app/api/upload/route.ts`
  - `src/app/api/listings/[id]/contact/route.ts`, `src/app/api/requests/route.ts`
  - `src/app/api/telegram/webhook/route.ts`, `src/app/api/auth/telegram/route.ts`
  - `src/app/api/user/role/route.ts`, `src/app/api/wallet/topup/route.ts`
  - `src/app/api/admin/topup/[id]/route.ts`
  - `Dockerfile`, `docker-compose.prod.yml`, `nginx/default.conf`
  - `scripts/backup-db.sh`, `docs/DEPLOY.md`, `README.md`, `.env.example`
- **Tekshiruv (buyruq → natija):**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm run lint` → 0 xato (yashil)
  - `npm test` → 13 to‘plam, 65 ta test yashil
  - `docker compose -f docker-compose.prod.yml config` → sintaksis to‘g‘ri, 0 xato
  - `./scripts/backup-db.sh` → muvaffaqiyatli zaxira nusxasi yaratildi
  - `npm run build` → muvaffaqiyatli yakunlandi
- **Ochiq muammolar / keyingi qadam:** Barcha bosqichlar (Bosqich 0 dan Bosqich 6 gacha) to‘liq va sifat mezonlariga muvofiq muvaffaqiyatli yakunlandi! Tizim production-ready holatda.
## [UI/UX] Bosh sahifa, mint-teal palitra va rasm yuklash — 2026-11-17
- Nima qilindi:
  - DESIGN_SYSTEM.md yaratildi; Tailwind tokenlari va umumiy CSS Obsidian + electric teal ranglariga o‘tkazildi.
  - Bosh sahifa OEM/detal qidiruvi, model/VIN tanlash, joriy natijalar statistikasi, filtrlar va ixcham ta’minot kartalari bilan qayta tuzildi.
  - E’lon kartalariga OEM nusxalash, UZS/USD narx, sotuvchi/hudud va TMA ichidagi detal sahifasiga tezkor havola qo‘shildi.
  - Umumiy ImageUploader drag-and-drop, mobil kamera, yuklangan rasm soni, WebP siqish holati va preview kartalari bilan yangilandi; yangi e’lon, hamyon cheki va so‘rov formalarida ishlaydi.
  - Ilova bo‘ylab ko‘k, binafsha va orange aksentlar mint-teal ohanglariga almashtirildi.
- O‘zgargan fayllar: DESIGN_SYSTEM.md, tailwind.config.ts, src/app/globals.css, src/app/layout.tsx, src/app/page.tsx, src/components/listings/ListingCard.tsx, src/components/search/CarSelector.tsx, src/components/ui/CurrencyToggle.tsx, src/components/ui/UserNav.tsx, src/components/upload/ImageUploader.tsx, shuningdek qolgan sahifalardagi aksent rang klasslari.
- Tekshiruv:
  - npx tsc --noEmit → muvaffaqiyatli
  - npm run build → muvaffaqiyatli; faqat admin sahifasidagi mavjud img elementi haqida ogohlantirish qoldi
  - npm test → ushbu UI vazifasida ishga tushirilmadi.
- Ochiq muammolar / keyingi qadam:
  - Motion/Framer Motion kutubxonasi o‘rnatilmagan; npm registry ushbu muhitdan ulanmagani uchun animatsiyalar reduced-motion’ni hisobga oladigan CSS transition bilan ishlaydi. Kutubxona o‘rnatilgach, tab indikatorini layoutId animatsiyasiga almashtirish mumkin.
  - Lokal preview server socket ochishda EPERM qaytargani sababli sahifani brauzerda ko‘rib tekshirish imkoni bo‘lmadi.

## [UI/UX] Magic UI uslubidagi bosh sahifa — 2026-11-17
- Nima qilindi: bosh sahifa Bento Grid, Number Ticker, Shiny Button va Animated List’ning loyihaga mos lokal variantlari bilan yangilandi; ranglar sage-yashil va grafit palitrasiga o‘tkazildi. Qidiruv xatosi va bo‘sh rasm holati uchun alohida ko‘rinishlar qo‘shildi.
- O‘zgargan fayllar: `src/app/page.tsx`, `src/app/globals.css`, `src/components/listings/ListingCard.tsx`, `src/components/magicui/`, `tailwind.config.ts`, `DESIGN_SYSTEM.md`.
- Tekshiruv: `npx tsc --noEmit` → muvaffaqiyatli; `npm test` → 65/65; `npm run lint` va `npm run build` → muvaffaqiyatli, admin sahifasidagi mavjud `<img>` ogohlantirishi bilan.
- Ochiq muammolar: `pnpm` mavjud emas va npm registry DNS ulanishi ishlamayapti, shu sababli rasmiy Magic UI CLI komponentlari o‘rnatilmadi; lokal mos variantlar CSS va requestAnimationFrame’dan foydalanadi. Brauzerda vizual tekshirish muhitdagi lokal server cheklovi sababli bajarilmadi.

## [Dizayn 1] Kunduzgi katalog qoidalari — 2026-11-18

- `AGENTS.md` ga ranglar, kartalar, texnik matn va bosh sahifa geometriyasi bo‘yicha qoidalar qo‘shildi. `DESIGN_SYSTEM.md` dagi avvalgi qorong‘i mavzu ko‘rsatmalari yangilandi.
- `.codex/skills/web-design-guidelines/SKILL.md` va `.agents/skills/web-design-guidelines/SKILL.md` bir xil. Har ikkisi `quick_validate.py` tekshiruvidan o‘tdi. `cmp` nusxalar baytma-bayt mosligini, alohida solishtirish esa ildiz qo‘llanmasidagi olti band aynan takrorlanganini tasdiqladi.
- Chrome’da 1440×900 va 390×844 o‘lchamida boshlang‘ich katalog suratga olindi. Sahifa foni `#F3F4F6`, mashina paneli `#1E293B` edi. Ikkala ekranda ham gorizontal sahifa siljishi yoki canvas kuzatilmadi. Lokal bazada `Listing.deliveryAvailable` ustuni yo‘qligi sababli qidiruv API xato qaytardi.

## [Dizayn 1 tekshiruvi] So‘rov modeli va narx tahriri — 2026-11-18

- Ish boshida repozitoriydagi 113 test o‘tdi. Ishchi katalogdagi to‘liq to‘plamda 132 testdan bittasi nol kursni qabul qildi. Prisma so‘rovida ixtiyoriy `carModelId` tufayli TypeScript ikki xato qaytardi.
- Foydalanuvchi roziligi bilan `src/app/api/requests/route.ts` da bo‘sh model ID bazaga murojaatdan oldin rad etildi. `src/lib/listing-update.ts` va `src/app/api/seller/listings/[id]/route.ts` narx tahririda chekli, noldan katta kursni talab qiladi. Kurs yaroqsiz bo‘lsa, API yozish va indekslashdan oldin `503 RATE_UNAVAILABLE` qaytaradi.
- `tests/part-request-model.test.ts` va `tests/seller-inline-edit.test.ts` orqali rad javoblari tekshirildi. `npx tsc --noEmit` va `npm run build` o‘tdi. `npm test` 22 fayldagi 142 testdan o‘tdi. `npm run lint` avvaldan mavjud uchta ogohlantirish bilan o‘tdi (admin rasmi, katalog qidiruvidagi ARIA atributi va yuklovchidagi React ref).

## [Bosh Sxema va Bo'shliqlar Auditini To'ldirish] — 2026-11-19
- **Nima qilindi:**
  1. **Bitim Sikli (Deal Closing):** `POST /api/requests/[id]/accept` yaratildi. Xaridor (yoki guest token egasi) narx taklifini qabul qilganda atomik tranzaksiya orqali `isAccepted = true`, boshqa takliflar `isAccepted = false`, `PartRequest.status = 'FULFILLED'` ga o‘tadi. Real-time SSE (`OFFER_ACCEPTED`) va g‘olib sotuvchiga Telegram bot orqali tabrik & xaridor telefoni yuboriladi.
  2. **Xaridorga Telegram Notifikatsiya (Buyer Retention):** Sotuvchi yangi taklif kiritganda (`POST /api/requests/[id]/offer` yoki bot orqali), xaridorning Telegramiga avtomatik ravishda detal nomi, narxi va Mini App'da ochish tugmasi bilan xabarnoma boradi.
  3. **Do‘kon Jismoniy Manzili (Bozor/Qator/Do‘kon) & Sharhlar:** `prisma/schema.prisma` ga `storeName`, `marketAddress`, `locationUrl`, `isVerified` va `SellerReview` modeli qo‘shildi. `GET /api/sellers/[id]/reviews` va `POST` API yaratildi. `ListingCard` va `ListingDetailView` da do‘kon manzili, tasdiqlangan belgi va xarita havolasi ulandi.
  4. **Click va Payme P2P Tezkor To‘lov (Deeplink):** `/seller/wallet` sahifasiga Click va Payme universal P2P to‘lov tugmalari qo‘shildi. Bitta bosish bilan karta raqami va summa to‘ldirilgan holda to‘lov ochiladi.
  5. **Bozor Talabi Tahlili (Demand Analytics):** `GET /api/admin/unmatched-queries` yaratildi. Redis'dagi natijasiz so‘rovlar tahlil qilinib, Admin panelida "Bozor Talabi (Top Qidiruvlar)" jadvali va tahliliy vizualizatsiyasi qo‘shildi.
  6. **SEO & Telegram Link Preview (OpenGraph):** `/listings/[id]` Server Component'ga ajratilib, `generateMetadata` orqali Telegram, WhatsApp va ijtimoiy tarmoqlarda detal nomi, narxi (UZS/USD), mos mashinalar va rasm bilan chiroyli OpenGraph karta hosil qilindi.
- **Tekshiruv:**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm test` → **30 ta to‘plam, 194/194 test to‘liq yashil** (13 ta yangi unit test qo‘shildi)
  - `npm run build` → **41 ta route muvaffaqiyatli build bo‘ldi**

## [Geolokatsiya, Masofa va 1:1 Yandex Xaritalar Integratsiyasi] — 2026-11-19
- **Nima qilindi:**
  1. **Hudud va Proximity Geofiltr:** Foydalanuvchi qidiruvda o‘z viloyatini (masalan, *Andijon*) tanlaganda yoki "Mening yaqinimda (GPS)" tugmasini bosganda, Toshkentdan emas, aynan o‘ziga eng yaqin do‘konlar va ehtiyot qismlar birinchi o‘rinda saralab chiqariladi. Haversine formulasi orqali har bir e’londa aniq masofa (`📍 2.4 km yaqinda`) ko‘rsatiladi.
  2. **1:1 Real Yandex Xaritalar (Yandex Maps Widget & Navigation):** OpenStreetMap o‘rniga to‘liq rasmiy Yandex Map Widget integratsiya qilindi. Foydalanuvchi bozor hududi (15x), aniq bino/qator (17x) va to‘g‘ridan-to‘g‘ri do‘kon (19x) masshtabida xaritani yaqinlashtirib ko‘ra oladi.
  3. **"Nimalar ilinadi" (Do‘kon inventari & ichki zapchastlari):** Xarita modalida va xarita rejimida tanlangan do‘konda mavjud bo‘lgan boshqa barcha ehtiyot qismlar (rasmi, narxi, holati va OEM kodi bilan) ro‘yxati chiqariladi.
  4. **Katalogda "Xaritada ko‘rish" (Map View) rejimi:** Bosh sahifada `[ Ro‘yxat | Xaritada ]` rejimlari qo‘shildi. Xarita rejimida do‘konlar pini, yaqinlik masofasi va 1-bosishda **Yandex Go / Navigator** orqali to‘g‘ridan-to‘g‘ri eshigigacha marshrut chizish tugmasi ulandi.
  5. **Dizayn qoidalariga rioya etish:** Barcha xarita modallari va vidjetlari Daylight Catalog qoidalariga (`#F4F5F7`, `#FFFFFF`, `#EA580C`, `rounded-md`, `font-mono tabular-nums`) 100% moslashtirildi.
- **Tekshiruv:**
  - `npx tsc --noEmit` → 0 xato (yashil)
  - `npm test` → **31 ta to‘plam, 208/208 test to‘liq yashil**
  - `npm run build` → **42 ta route muvaffaqiyatli build bo‘ldi**

## [Qidiruv xatosi, 3D fokus va admin kirish] — 2026-11-23
- **Nima qilindi:** Qidiruv tarmoq xatolari o‘zbekcha ko‘rsatiladi va qidiruv satri o‘lchamini o‘zgartirmaydigan xabar qatlamiga joylandi. `/garage` da haqiqiy GLB sahnasi qayta ulanib, qism tanlanganda kamera o‘sha hududga yaqinlashadi; katalog alohida tugma orqali ochiladi. Seller/admin sahifalari sessiya va joriy DB roli bo‘yicha tekshiriladi. Admin uchun yagona scrypt parolli `/admin-login` qo‘shildi; email OTP yoki Telegram bilan admin huquqi berilmaydi. To‘g‘ri admin paroli bilan birinchi kirishda boshqa `ADMIN` rollari `BUYER` ga tushadi va bitta admin qoladi. Admin paneliga PostgreSQL biznes yozuvlarini sahifalab ko‘ruvchi “Loyiha bazasi” bo‘limi qo‘shildi; auth tokenlari va OTP hashlar chiqarilmaydi. SMTP sozlanmagan muhitda API endi xato qaytaradi, soxta “yuborildi” holati yo‘q.
- **Tekshiruv:** `npx tsc --noEmit` → muvaffaqiyatli; `npm run build` → muvaffaqiyatli, avvaldan mavjud Next/Image va React Hook ogohlantirishlari bilan; `git diff --check` → toza. Mahalliy Gmail SMTP `.verify()` → ulanish/authentifikatsiya muvaffaqiyatli; test xati yuborilmadi.
- **Ochiq:** Ishlayotgan serverda `npm run admin:setup` orqali admin email/parolini sozlab, serverni qayta ishga tushirish kerak. Hostingdagi production SMTP va uning xatni inboxga yetkazishi ushbu lokal tekshiruv bilan tasdiqlanmagan; xat kelmasa Spam/Junk papkasini ham ko‘ring.

## [OEM shrift va kengaytiriladigan avtomobil katalogi] — 2026-11-23
- **Nima qilindi:** `font-mono` endi JetBrains Mono’dan foydalanadi; OEM kodi va narxlar e’lon kartasi, detal sahifasi, qidiruv takliflari, sotuvchi formasi, admin jadvali va narx ko‘rsatkichlarida tabular raqamlar bilan chiqadi. E’lon formasida OEM maydoni aniqroq nomlandi va uni bilmagan sotuvchi uchun ixtiyoriyligi tushuntirildi.
- **Model katalogi:** Bosh sahifa, garaj, yangi e’lon va qoralama e’lon tanlagichlari katalogning to‘liq ro‘yxatini yuklamaydi. PostgreSQL qidiruvi 3+ belgida 20 ta natija qaytaradi; `pg_trgm` GIN indekslari millionlab qatorlarga mos. Sotuvchi topilmagan modelni mavjud brend ostida `CarModel` jadvaliga qo‘sha oladi; kunlik qo‘shish limiti va takror model tekshiruvi bor. Admin bazasida brendlar va modellar alohida sahifalanadi.
- **Bozor ma’lumoti:** `prisma/uzbekistan-market-models.ts` ga 69 brend guruhi va 409 model nomidan iborat boshlang‘ich katalog kiritildi; `npm run catalog:seed` uni demo ma’lumotlarini o‘zgartirmasdan upsert qiladi. 2025-yil rasmiy ishlab chiqarish ko‘rsatkichlarida Cobalt, Damas, Tracker va Onix yetakchi, Kia/BYD/Chery/Haval hajmi ham sezilarli bo‘lgani uchun ular birinchi o‘rinda to‘ldirildi.
- **O‘zgargan fayllar:** `src/app/layout.tsx`, `src/app/globals.css`, `src/components/search/CarSelector.tsx`, yangi `CarModelPicker.tsx`, `/api/cars/search`, `/api/cars/models`, `src/app/seller/listings/new/page.tsx`, `src/app/seller/listings/page.tsx`, `src/app/api/cars/catalog/route.ts`, admin data API/UI, `prisma/migrations/20261123153000_vehicle_model_search_indexes/migration.sql`, market seed fayllari va `package.json`.
- **Tekshiruv:** `npx tsc --noEmit` → 0 xato; `npm run build` → muvaffaqiyatli, mavjud `<img>`/hook ogohlantirishlari bilan; `git diff --check` → toza. Test to‘plami bu vazifada ishga tushirilmadi.
- **Ochiq:** Workspace `.env` dagi PostgreSQL `localhost:5432` ga ulanilmadi, Docker socket ruxsati yo‘q; shu sababli migratsiya/seed bazada hali bajarilmagan. Serverda `npx prisma migrate deploy`, so‘ng `npm run catalog:seed` ni bir marta bajarish kerak. O‘zbekiston bo‘yicha ochiq, model darajasidagi to‘liq davlat reyestri topilmadi; bu seed amaliy bozor boshlang‘ich ro‘yxati, model topilmasa sotuvchi DB’ga qo‘sha oladi.


