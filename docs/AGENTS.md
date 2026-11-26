# AGENTS.md — AvtoPoisk: AI Coding Agent uchun topshiriq va qo‘llanma

> Bu fayl loyiha ildiziga (`Avto Poisk/AGENTS.md`) qo‘yiladi. Claude Code ishlatsangiz nusxasini `CLAUDE.md` deb ham saqlang.
> Birga o‘qiladigan hujjat: `LOYIHA_QOLLANMASI.md` (biznes mantiq va arxitektura qoidalari).

---

## 0. Qisqacha (TL;DR)

Sen AvtoPoisk loyihasini **ishlaydigan MVP** holatigacha yetkazadigan coding agentsan.

- Poydevor bor: Prisma sxema (20+ model), backend mantiq, 40 ta unit test, build o‘tadi.
- Yetishmaydi: **bog‘lovchi bo‘laklar** — git, baza migratsiyasi, `/login`, TMA avto-login, `billing-status` API, CSV import UI, detal sahifa, bot/SSE real ulanishi, Meilisearch sinxronizatsiyasi, production deploy.
- Ishni **0 dan 6 gacha bo‘lgan bosqichlar** bo‘yicha ketma-ket bajar. Har bosqich oxirida: `tsc` + `test` + `build` yashil → commit → `PROGRESS.md` yangilanadi.
- MVP maqsadi bitta asosiy oqim ishlashi: **xaridor so‘rov qoldiradi → mos sotuvchilarga Telegramdan xabar boradi → sotuvchi narx taklif qiladi → xaridor ekranida jonli ko‘rinadi.** Qolgan hamma narsa shu oqimga xizmat qiladi.

---

## 1. Ish tartibi (qat’iy qoidalar)

1. **Avval o‘qi, keyin yoz.** Har vazifadan oldin tegishli fayllarni to‘liq o‘qi (`schema.prisma`, `src/lib/*`, tegishli `route.ts` va sahifalar).
2. **Hujjatdagi audit qo‘lda yozilgan — unga ko‘r-ko‘rona ishonma.** 0-bosqichda har bir da’voni o‘zing tekshir va natijani `STATUS.md` ga yoz.
3. **Taxmin qilma.** Model nomi, maydon nomi, response shakli noma’lum bo‘lsa — `grep`/o‘qish bilan aniqla. Frontend allaqachon kutayotgan response shaklini **o‘zgartirma**, backendni unga moslab yoz.
4. **Bitta vazifa — bitta commit.** Commit formati: Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `test:`, `docs:`).
5. **"Tayyor" degani — isbot.** Har vazifada "Qabul mezoni"dagi buyruqlarni yurgiz va natijasini ko‘rsat. Yurgizmasdan "tayyor" dema.
6. **Testlarni yashil qilish uchun o‘chirma yoki yumshatma.** Test xato qilsa — kodni to‘g‘rila. Yangi mantiq uchun yangi test yoz.
7. **Foydalanuvchi qo‘li kerak bo‘lsa to‘xta** (token, domen, OAuth kalit, BotFather). 8-bo‘limdagi shaklda aniq ko‘rsatma yoz, so‘ng mock/stub bilan keyingi vazifaga o‘t. Bloklanib o‘tirib qolma.
8. **Ruxsatsiz qilma:**
   - `prisma migrate reset`, `DROP`, ma’lumot o‘chiradigan har qanday buyruq;
   - `git push --force`, `.env` ni commitga qo‘shish;
   - katta yangi dependency (auth/ORM/UI kutubxonasi) qo‘shish — avval asos ber;
   - 2-bo‘limdagi qoidalarni buzadigan har qanday o‘zgarish.
9. **Hajmni nazorat qil.** Bu MVP. 10-bo‘limdagi "hozir qilinmaydi" ro‘yxatiga tegma.

---

## 2. O‘zgarmas 6 ta arxitektura qoidasi (buzma)

| # | Qoida | Agent uchun ma’nosi |
|---|---|---|
| 1 | **ZERO SMS** | Eskiz/PlayMobile/Twilio kabi pullik SMS yo‘q. Web: Google OAuth + Email OTP (+ ixtiyoriy Telegram Login Widget). TMA: `initData` HMAC-SHA256. |
| 2 | **Dual Currency** | Har e’londa `priceUsd` va `priceUzs` saqlanadi. Kurs: CBU API yoki admin qo‘lda. `[UZS \| USD]` almashtirgich sahifani qayta yuklamasdan ishlaydi (`CurrencyContext`). |
| 3 | **Manual Wallet Top-Up** | Humo/Uzcard kartaga o‘tkazma + chek skrinshoti (`TopUpRequest`). Admin tasdiqlaganda balans **atomik** oshadi. Payme/Click ulanmaydi (MCHJ yo‘q). |
| 4 | **Dinamik monetizatsiya** | `freeListingLimit` + `chargeMode` (`FREE` / `FIXED_FEE` / `PERCENTAGE`) faqat `/admin` dan boshqariladi. Kodga qattiq yozilmaydi. |
| 5 | **Smart CSV + Gemini** | Nomi/narxi yo‘q qatorlar AI ga **bormasdan** tashlanadi. To‘g‘rilari 50 tadan partiyada `gemini-2.5-flash` ga ketadi. |
| 6 | **Real-time PartRequest** | Xaridor so‘rovi → brendga mos sotuvchilarga bot xabari (inline tugma) → narx taklifi → SSE orqali xaridorga jonli. |

---

### Kunduzgi katalog dizayni

- **Fon va matn.** Veb va Telegram Mini App katalogida tizim mavzusidan qat’i nazar yorug‘ rejimni qo‘llang. Sahifa foni `#F5F5F7` (`--background`), asosiy matn `#1D1D1F` (`--foreground`), ikkilamchi matn `#86868B` (`--muted`). `dark:` klasslarini ishlatmang.
- **Kartalar va panellar.** Sirt `#FFFFFF`, chegara `1px solid #E5E5EA`. Interaktiv kartaning chegarasi hover holatida `#D1D1D6` bo‘lsin (`hover:border-[var(--border-hover)]`). Xira katta soyalar (`shadow-xl`, `shadow-2xl`) va qorong‘i o‘yin uslubidagi gradientlar taqiqlanadi.
- **Brend va asosiy tugma.** Yagona brend aksent rangi `#2F80ED` (`var(--accent)`) ni ishlating. Asosiy tugmada `font-bold text-white`, hover holatida fon `#1F6FD0` (`var(--accent-hover)`) bo‘lsin.
- **Texnik sirtlar.** Avtomobil tanlash paneli va bannerlarda `#1D1D1F` fon, oq matn va oq kiritish maydonlarini ishlating. Maydon ichidagi qiymat `#1D1D1F` rangida o‘qilsin.
- **Texnik qiymatlar.** Har bir OEM kodi, VIN, yil hamda UZS va USD narxiga `font-mono tabular-nums` (`JetBrains Mono`) qo‘llang. Bu qoida kiritish maydonlari, kartalar, jadvallar, tafsilotlar va ikkilamchi narxga ham tegishli.
- **Shakl va Tailwind v3.** Karta, maydon va tugma burchaklari 4–6 px (`rounded` yoki `rounded-md`) bo‘lsin. `rounded-3xl` hamda Tailwind v4 klasslari (`shadow-xs`, `shadow-2xs`, `outline-hidden`) taqiqlanadi. Bosh sahifaga bezak sifatida 3D WebGL canvas joylashtirmang.
- **Xabarlar.** `alert()`, `confirm()`, `prompt()` o‘rniga `sonner` toast va tasdiqlash modallarini ishlating.

Bu qoidalarni yangilaganda `.codex/skills/web-design-guidelines/SKILL.md` va `.agents/skills/web-design-guidelines/SKILL.md` nusxalarini birga yangilang.

---

## 3. Texnologik stack (qisqa)

Next.js 15 (App Router, React 19, TS, Server Actions) · TailwindCSS + shadcn/ui + lucide · PostgreSQL 16 + Prisma · Meilisearch · Redis (Pub/Sub) + SSE · grammY (bot) · `@google/generative-ai` · `browser-image-compression` · Vitest · Docker Compose + Nginx.

Auth kutubxonasi versiyasini `package.json` dan aniqla (NextAuth v4 yoki Auth.js v5) — env o‘zgaruvchi nomlari va API shunga qarab farq qiladi.

---

## 4. Dastlabki holat — **tekshirilishi shart bo‘lgan** da’volar

| # | Da’vo | Qanday tekshiriladi |
|---|---|---|
| 1 | `.git` yo‘q | `ls -a` |
| 2 | Baza yo‘q, `prisma/migrations` yo‘q | `ls prisma`, `docker ps` |
| 3 | `/login` sahifasi yo‘q, lekin `auth.ts` unga yo‘naltiradi | `ls src/app/login`, `grep -n "signIn" src/lib/auth.ts` |
| 4 | TMA avto-login frontendda ulanmagan | `grep -rn "initData" src` |
| 5 | `/api/seller/billing-status` yo‘q, lekin sahifa chaqiradi | 0-bosqichdagi endpoint solishtirish |
| 6 | CSV import uchun UI yo‘q | `ls src/app/seller` |
| 7 | Komponentlar dublikat | `find src/components -type f` |
| 8 | `.env` kalitlari placeholder | `.env` ni o‘qi (**qiymatlarni hech qayerga chop etma**) |
| 9 | 40 test o‘tadi, build o‘tadi | `npm test`, `npm run build` |

---

## 5. Bosqichlar

> Har bosqich tuzilishi: **Maqsad → Vazifalar → Qabul mezoni.** Bosqichni tugatmasdan keyingisiga o‘tma (4-bosqichning bot kodi bundan mustasno — token yo‘q bo‘lsa mock bilan davom et).

---

### Bosqich 0 — Haqiqatni aniqlash (kod yozmasdan)

**Maqsad:** loyiha holatining isbotlangan surati.

```bash
node -v && npm -v && docker -v
npm ci || npm install
npx tsc --noEmit
npm run lint
npm test
npm run build

# mavjud API yo‘llari
find src/app/api -name "route.ts" | sort

# frontend chaqirayotgan /api endpointlar
grep -rnoE "fetch\(['\"\`]/api[^'\"\`)?]*" src --include=*.ts --include=*.tsx | sort -u

# ishlatilayotgan env o‘zgaruvchilar nomlari (faqat nomlar)
grep -rhoE "process\.env\.[A-Z0-9_]+" src prisma scripts 2>/dev/null | sort -u

# dublikat komponentlar
find src/components -type f | sort
```

**Vazifalar**
- [ ] Frontend chaqirayotgan endpointlarni mavjud `route.ts` lar bilan solishtir. **Faqat `billing-status` emas — boshqa yetishmayotganlari ham bo‘lishi mumkin.** Hammasini ro‘yxatla.
- [ ] `prisma/schema.prisma` ni o‘qib, asosiy modellarning (User, Listing, TopUpRequest, PartRequest, Offer/Bid, Settings va h.k.) haqiqiy nomlarini va pul maydonlari turini (`Int`/`Decimal`/`Float`) yoz. **Pul uchun `Float` ishlatilgan bo‘lsa — buni xavf sifatida belgila**, o‘zgartirishni 6-bosqichda taklif qil.
- [ ] `STATUS.md` yarat: jadval — *Da’vo | Haqiqat | Dalil (buyruq/fayl)* + "topilgan qo‘shimcha muammolar" bo‘limi.

**Qabul mezoni:** `STATUS.md` mavjud; `tsc`/`test`/`build` natijalari yozilgan; yetishmayotgan endpointlarning to‘liq ro‘yxati bor. Kod o‘zgarmagan.

---

### Bosqich 1 — Infratuzilma va baza

**Maqsad:** `npm run dev` baza bilan ishlaydi, hamma narsa versiyalangan.

**Vazifalar**
- [ ] **1.1 Git:** `git init`; `.gitignore` (`node_modules`, `.next`, `.env`, `.env.*` (`.env.example` dan tashqari), `uploads/`, `*.log`); **`.env.example`** yarat (faqat nomlar va izohlar, haqiqiy qiymatlarsiz); birinchi commit. `.env` commitga tushmaganini `git ls-files | grep -n "^.env$"` bilan tekshir.
- [ ] **1.2 Dev compose:** `docker-compose.prod.yml` ni o‘zgartirmasdan, `docker-compose.dev.yml` yarat: Postgres 16, Redis 7, Meilisearch — portlar faqat `127.0.0.1` ga bog‘langan, volume’lar va healthcheck bilan. `package.json` ga skriptlar: `db:up`, `db:down`, `db:migrate`, `db:seed`, `dev:setup`.
- [ ] **1.3 Prisma:** `npx prisma validate` → `npx prisma migrate dev --name init` → `prisma/migrations` ni commit qil. Seed ni `package.json` `prisma.seed` ga ulab, **idempotent** (`upsert`) ekanini tekshir (ikki marta yurgizib ko‘r). Admin parolini seeddan emas, env dan ol; default parol qoldirma.
- [ ] **1.4 Health:** `GET /api/health` — Postgres, Redis, Meilisearch holatini qaytaradi (hech qanday sir ma’lumotsiz).

**Qabul mezoni**
```bash
npm run db:up && npm run db:migrate && npm run db:seed
npm run dev   # alohida terminalda
curl -s localhost:3000/api/health   # {"db":"ok","redis":"ok","meili":"ok"}
git status    # toza, .env tracked emas
```

---

### Bosqich 2 — Autentifikatsiya va yetishmayotgan API

**Maqsad:** foydalanuvchi web’da ham, Telegram ichida ham tizimga kira oladi; sotuvchi sahifalari ishlaydi.

**Vazifalar**

- [ ] **2.1 `/login` sahifasi** (`src/app/login/page.tsx`). Mobile-first, o‘zbek (lotin) interfeys.
  - "Google bilan kirish" tugmasi.
  - Email kiritish → 6 xonali kod kiritish (2 qadamli forma).
  - `callbackUrl` ni hurmat qil; kirgandan so‘ng rolga qarab yo‘naltir (SELLER → `/seller`, ADMIN → `/admin`, qolgani → `/`).
  - **Email OTP xavfsizligi:** kod `crypto.randomInt` bilan; bazada **hash** (sha256) ko‘rinishida; amal qilish muddati 10 daqiqa; 5 ta noto‘g‘ri urinishdan keyin bloklanadi; qayta yuborish oralig‘i 60 soniya; IP va email bo‘yicha rate limit (Redis); foydalanuvchi mavjudligini xato matni orqali oshkor qilma.
  - Mavjud tokenlar modeli bo‘lsa (NextAuth `VerificationToken` yoki o‘zimizniki) — shuni ishlat, yangisini ixtiro qilma.
  - SMTP: agar SMTP sozlanmagan bo‘lsa, dev rejimda kodni **faqat server konsoliga** chiqar (prod’da hech qachon).
  - *(Ixtiyoriy, tavsiya)* Telegram Login Widget — web uchun bepul va aksariyat foydalanuvchi Telegram’da. Faqat Google/Email tayyor bo‘lgandan keyin, `initData`dan alohida HMAC tekshiruvi bilan (widget hash algoritmi boshqacha: `secret = SHA256(botToken)`).

- [ ] **2.2 TMA avto-login**
  - `layout.tsx` ga `https://telegram.org/js/telegram-web-app.js` skriptini ulang (`next/script`, `beforeInteractive`).
  - Client komponent `TelegramAuth` (yoki `AuthProvider` ichida): `window.Telegram?.WebApp?.initData` bo‘sh bo‘lmasa → `WebApp.ready()`, `WebApp.expand()` → mavjud `/api/auth/telegram` (yoki shunga mos NextAuth Credentials provider) orqali sessiya och. Sessiya allaqachon bor bo‘lsa qayta kirmaslik.
  - Server tomonda tekshir (mavjud kodni o‘qib, quyidagilar borligini ta’minla): `secret = HMAC_SHA256("WebAppData", botToken)`; `hash` ni `crypto.timingSafeEqual` bilan solishtirish; `auth_date` yangiligi (≤ 1 soat); `initDataUnsafe` ga **hech qachon** ishonma; foydalanuvchi `telegramId` bo‘yicha `upsert`.
  - Brauzerdan (Telegramsiz) ochilganda hech narsa buzilmasin — oddiy `/login` oqimi ishlasin.

- [ ] **2.3 Navbar:** "Kirish" / profil menyusi (ism, rol, hamyon balansi — sotuvchi uchun) / "Chiqish". TMA ichida "Chiqish" yashirilsin.

- [ ] **2.4 Yo‘l himoyasi:** `middleware.ts` yoki server-side tekshiruv: `/seller/*` → kirgan foydalanuvchi; `/admin/*` → faqat `ADMIN`. **Har bir API route ichida ham** rol tekshiruvi bo‘lsin (middleware yetarli emas).

- [ ] **2.5 `GET /api/seller/billing-status`**
  - Avval `src/app/seller/listings/new/page.tsx` ni o‘qib, frontend **qanday maydonlarni kutayotganini** aniqla va shunga moslab yoz.
  - Taxminiy kontrakt (frontend boshqacha kutsa, frontendniki ustun): 
    ```json
    {
      "balanceUzs": 0,
      "chargeMode": "FIXED_FEE",
      "freeListingLimit": 20,
      "freeListingsUsed": 3,
      "freeListingsRemaining": 17,
      "nextListingFeeUzs": 0,
      "canPublish": true
    }
    ```
  - Faqat kirgan sotuvchi o‘z ma’lumotini ko‘radi (401/403 to‘g‘ri qaytsin). Hisoblash mantiqi `src/lib` da alohida funksiya bo‘lsin va **unit test** bilan qoplansin (FREE, FIXED_FEE, PERCENTAGE, limit chegarasi, balans yetmasligi).

**Qabul mezoni**
```bash
npx tsc --noEmit && npm test && npm run build
```
Qo‘lda: (a) Email OTP orqali kirish; (b) noto‘g‘ri kod 5 marta → bloklanadi; (c) kirmagan holda `/seller` → `/login`; (d) oddiy foydalanuvchi `/admin` → rad etiladi; (e) `/seller/listings/new` xatosiz ochiladi; (f) TMA logini uchun `initData` tekshiruv funksiyasi testlari: to‘g‘ri imzo, buzilgan imzo, eskirgan `auth_date`.

---

### Bosqich 3 — Sotuvchi oqimi, CSV UI va tozalash

**Maqsad:** sotuvchi e’lon qo‘sha oladi, hamyonini to‘ldira oladi, ommaviy yuklay oladi; xaridor e’lon detalini ko‘ra oladi.

**Vazifalar**

- [ ] **3.1 E’lon yaratish (end-to-end).**
  - Rasm brauzerda siqiladi (WebP, < 150KB), serverda mime/hajm qayta tekshiriladi.
  - Narx: foydalanuvchi bitta valyutada kiritadi → server joriy kurs bilan ikkinchisini hisoblab **ikkalasini** saqlaydi. Yaxlitlash qoidasi bitta joyda (`src/lib/currency`).
  - Haq yechish: e’lon yaratish va balansdan yechish **bitta `prisma.$transaction` ichida**. Balans yetmasa — `402` va "hamyonni to‘ldiring" havolasi; e’lon yaratilmaydi.
  - Mashina brendi/modeli va OEM kod bog‘lanishi katalogdan olinadi.

- [ ] **3.2 Hamyon va top-up.**
  - Admin karta raqami/ismi **sozlamalardan** olinadi (kodda qattiq yozilmaydi), sotuvchi sahifasida ko‘rsatiladi.
  - Chek yuklash: fayl turi (magic bytes), hajm (≤ 5MB) tekshiruvi; fayl `public/` ga **qo‘yilmaydi** — faqat admin ko‘ra oladigan himoyalangan route orqali beriladi.
  - **Admin tasdiqlash idempotent bo‘lsin:** `updateMany({ where: { id, status: 'PENDING' }, data: { status: 'APPROVED' } })` natijasi `count === 1` bo‘lsagina balans oshiriladi — hammasi bitta tranzaksiyada. Ikki marta bosish yoki ikki admin bir vaqtda bosish balansni ikki marta oshirmasligi kerak. Bunga **test** yoz.
  - Har balans o‘zgarishi uchun yozuv (ledger/transaction jadvali bor bo‘lsa shuni, yo‘q bo‘lsa minimal `WalletTransaction` migratsiyasi bilan) — kim, qachon, qancha, nima sababli.

- [ ] **3.3 CSV/Excel import UI — `/seller/import`.**
  - Avval `/api/import/csv` route ni o‘qi: u `multipart` kutadimi yoki JSON — UI shunga moslashadi.
  - Oqim: fayl tanlash (`.csv`, `.xlsx`) → **namuna shablonni yuklab olish** havolasi → yuklash → natija: *qabul qilindi / tashlab yuborildi (sabab bilan) / xato* hisoblari → xato qatorlarni ko‘rsatish.
  - Chegaralar: fayl ≤ 5MB, qatorlar ≤ ~5000; haddan oshsa aniq xabar.
  - Gemini chaqiruvida: `responseMimeType: 'application/json'` + sxema; javobni **zod bilan tekshir**; bitta partiya xato bersa butun import to‘xtamasin (qayta urinish + exponential backoff, keyin shu partiya "xato" deb belgilanadi).
  - Katta fayl uchun progress ko‘rsatish (polling yoki SSE); imkon bo‘lsa import `ImportJob` yozuvi sifatida kuzatilsin.
  - Sotuvchi menyusiga "Ommaviy yuklash" havolasi qo‘shilsin.
  - **Gemini xavfsizlik filtri (muhim):** Gemini ba’zan zararsiz ehtiyot qism qatorlarini ham `PROHIBITED_CONTENT` / `blockReason` bilan bloklaydi va butun partiya javobsiz qoladi. Bu filtrni `safetySettings` bilan o‘chirib bo‘lmaydi, shuning uchun:
    - Prompt boshiga kontekst qo‘sh: "Bu avtomobil ehtiyot qismlari katalogi, barcha so‘zlar texnik ma’noda ishlatilgan."
    - Javobdagi `promptFeedback.blockReason` ni tekshir. SDK xato tashlasa, xabar matnida "Prohibited Use" yoki "blockReason" ni qidir.
    - Bloklangan partiyani ikkiga bo‘lib rekursiv qayta yubor. Bitta qatorgacha qisqarsa, uni `NEEDS_REVIEW` (sabab: `ai_blocked`) deb belgila va import to‘xtamasin.
    - UI da "qo‘lda ko‘rib chiqish kerak" qatorlari alohida ko‘rsatilsin.
    - Unit test yoz: (1) mock model birinchi chaqiruvda bloklasin, partiya bo‘linib qayta ishlansin; (2) bitta qator doim bloklansin, natija `NEEDS_REVIEW` bo‘lsin.

Namuna (loyiha kodiga moslab yoz, ko‘r-ko‘rona ko‘chirma):

```ts
async function classifyBatch(rows: Row[]): Promise<Result[]> {
  try {
    const res = await model.generateContent(buildPrompt(rows));
    const block = res.response.promptFeedback?.blockReason;
    if (block) throw new BlockedError(block);
    return parseAndValidate(res.response.text()); // zod bilan
  } catch (e) {
    if (e instanceof BlockedError || isBlockedMessage(e)) {
      if (rows.length === 1)
        return [{ ...rows[0], status: 'NEEDS_REVIEW', reason: 'ai_blocked' }];
      const mid = Math.ceil(rows.length / 2);
      return [
        ...(await classifyBatch(rows.slice(0, mid))),
        ...(await classifyBatch(rows.slice(mid))),
      ];
    }
    throw e;
  }
}
```

- [ ] **3.4 `/listings/[id]` detal sahifasi:** rasm(lar), narx (`PriceDisplay` orqali — valyuta almashtirgichga javob beradi), mashina moslik, holat, OEM, sotuvchi (telefon/Telegram bilan bog‘lanish tugmasi), "So‘rov qoldirish" havolasi. 404 holati. E’lon kartalari shu sahifaga olib borsin.

- [ ] **3.5 Dublikat komponentlarni tozalash.**
  - Har juftlik (`CarSelector`, `PriceDisplay`, boshqalar) uchun: `diff` qil, qaysi biri ko‘proq import qilinishini aniqla (`grep -rn`), mantiq farqi bo‘lsa **birlashtir** (yaxshisini qoldir), importlarni yangila, keyin ortiqchasini o‘chir.
  - Maqsad struktura: umumiy UI → `components/ui/`, funksional guruhlar → `components/search/`, `components/seller/` va h.k. Ildizdagi tarqoq fayllar qolmasin.
  - Har juftlikdan keyin `tsc` + `build`.

**Qabul mezoni**
```bash
npx tsc --noEmit && npm test && npm run build
```
Qo‘lda: sotuvchi → e’lon qo‘shadi (bepul limit ichida) → limit tugagach haq yechiladi → balans yetmasa 402; top-up so‘rovi → admin ikki marta bosadi → balans **bir marta** oshadi; kichik CSV yuklanadi, noto‘g‘ri qatorlar sababi bilan ko‘rinadi; Gemini bloklagan qatorlar NEEDS_REVIEW sifatida ko‘rinadi, import to‘xtamaydi; e’lon kartasi → detal sahifa ochiladi; `find src/components` da dublikat yo‘q.

---

### Bosqich 4 — Telegram bot, PartRequest va SSE (asosiy oqim)

**Maqsad:** MVP ning yuragi ishlaydi.

**Vazifalar**

- [ ] **4.1 Bot ishga tushirish (grammY).**
  - **Dev:** long polling skripti (`scripts/bot-dev.ts`, `npm run bot:dev`) — boshlashdan oldin `deleteWebhook`.
  - **Prod:** webhook route (`/api/telegram/webhook`), `X-Telegram-Bot-Api-Secret-Token` sarlavhasini tekshiradi; `scripts/set-webhook.ts` webhookni o‘rnatadi. Bir vaqtda faqat bittasi (polling yoki webhook) faol bo‘lishi mumkin.
  - `/start`: salom + "Ilovani ochish" tugmasi (WebApp). Sotuvchi bo‘lsa — Telegram akkauntini profilga bog‘lash oqimi (mavjud mantiq bor-yo‘qligini tekshir).
  - Bot token yo‘q bo‘lsa, ilova qulamasin: bot moduli "disabled" rejimda ishlasin va aniq log yozsin.

- [ ] **4.2 PartRequest yaratilganda tarqatish.**
  - Mos sotuvchilarni tanlash: so‘rovdagi mashina brendiga mos va Telegrami bog‘langan sotuvchilar.
  - Xabar: detal nomi, mashina, izoh, rasm (bo‘lsa) + inline tugma `💰 Narx taklif qilish` (`callback_data: "offer:<requestId>"` — 64 bayt chegarasiga e’tibor).
  - Tarqatish **navbat bilan va cheklangan tezlikda** (≈ 25 xabar/s dan oshmasin; `@grammyjs/auto-retry` yoki o‘zingiz 429 `retry_after` ni qayta ishlang). `403` (bot bloklangan) bo‘lsa sotuvchi Telegram’ini nofaol deb belgilang. Bir sotuvchiga bitta so‘rov uchun bitta xabar.
  - Tarqatish so‘rov yaratish javobini **kutdirmasin** (fon vazifa/navbat).

- [ ] **4.3 Narx taklif qilish oqimi.**
  - Tugma bosilganda: bot "Narxni yozing (masalan: `250000` yoki `20$`)" deb so‘raydi; holat Redis’da (`tg:offer:<telegramId>`, TTL 10 daqiqa).
  - Matnni ajratuvchi funksiya (`parseOfferPrice`): `250000`, `250 000`, `250000 so'm`, `20$`, `20 usd` — raqam va valyutani aniqlaydi, noto‘g‘ri bo‘lsa aniq xabar. **Unit test** majburiy.
  - Taklif bazaga yoziladi (mavjud Offer/Bid modelini ishlat), dual currency qoidasiga muvofiq ikkala narx saqlanadi; bir sotuvchi bir so‘rovga bittadan ko‘p faol taklif bera olmaydi (yoki yangilanadi — mavjud mantiqqa qara).
  - Sotuvchi akkaunti so‘rovga mos kelmasa yoki so‘rov yopilgan bo‘lsa — tushunarli rad javobi.

- [ ] **4.4 SSE — `/api/requests/[id]/stream`.**
  - `export const dynamic = 'force-dynamic'`, `runtime = 'nodejs'`.
  - Sarlavhalar: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, **`X-Accel-Buffering: no`**.
  - Heartbeat (`: ping`) har ~20 soniyada.
  - Redis Pub/Sub uchun **alohida subscriber ulanish** (`duplicate()`); `request.signal` abort bo‘lganda obuna va ulanishni tozala (xotira oqishi bo‘lmasin).
  - **Avtorizatsiya:** faqat so‘rov egasi (va admin) obuna bo‘la oladi.
  - Mijoz (`/requests/[id]`): `EventSource`, uzilsa avtomatik qayta ulanish, ulanganda mavjud takliflarni bir marta yuklab olish (o‘tkazib yuborilganlar uchun).
  - Taklif yozilganda `request:<id>` kanaliga publish.

- [ ] **4.5 Real sinov uchun yo‘riqnoma** (`docs/TELEGRAM_SETUP.md`): BotFather’da `/newbot`, token; Mini App uchun **HTTPS** majburiy — dev’da `cloudflared tunnel` yoki `ngrok`; menyu tugmasi (BotFather → Bot Settings → Menu Button yoki `setChatMenuButton`); web uchun `/setdomain` (agar Login Widget ishlatilsa).

**Qabul mezoni**
- Unit testlar: `parseOfferPrice`, callback data parser, navbat/rate-limit logikasi (Telegram mock bilan).
- Integratsion (mock bot + haqiqiy Redis/Postgres): so‘rov yaratish → xabar yuborish funksiyasi mos sotuvchilar uchun chaqirildi → taklif yozildi → SSE’da hodisa keldi.
- Haqiqiy token mavjud bo‘lsa — qo‘lda butun oqim; yo‘q bo‘lsa 8-bo‘lim bo‘yicha foydalanuvchiga ko‘rsatma yoz.

---

### Bosqich 5 — Qidiruv (Meilisearch)

**Maqsad:** 4 xil yozuvda (lotin, o‘zbek kirill, rus, jargon) qidiruv topadi; Meilisearch ishlamasa ham sayt ishlaydi.

**Vazifalar**
- [ ] **5.1 Indeks sozlamalari** (skript orqali, idempotent): `searchableAttributes` (nom, OEM, brend, model, tavsif, toifa, `searchText`), `filterableAttributes` (brend, model, holat, shahar, narx, sotuvchi, status), `sortableAttributes` (narx, sana), sinonimlar (`src/lib` dagi lug‘at), typo tolerance.
- [ ] **5.2 Matn normalizatsiyasi:** kichik harf; o‘zbek apostroflarini bir xillashtirish (`o‘`, `oʻ`, `o'`, `o’`, `` o` ``); **kirill → lotin transliteratsiya** (o‘zbek kirillini lotinga o‘giradi). Indekslashda asl matn + transliteratsiyalangan variant `searchText` ga yoziladi; qidiruvda so‘rov ham xuddi shunday normalizatsiya qilinadi. Rus so‘zlari ("колодки") sinonimlar lug‘ati orqali ulanadi. **Unit test:** `"тормоз колодкаси"`, `"колодки"`, `"nakladka"`, `"tormoz kolodkasi"` bir xil e’lonlarni topishi kerak (lug‘atdagi sinonimlarga qarab).
- [ ] **5.3 Sinxronizatsiya skripti** `scripts/meili-sync.ts` (`npm run search:sync`): bazadagi faol e’lonlarni 500 tadan partiyada yuboradi; qayta yurgizish xavfsiz (primary key bo‘yicha upsert).
- [ ] **5.4 Real vaqtda yangilash:** e’lon yaratilganda/tahrirlanganda/o‘chirilganda/muddati tugaganda indeks yangilansin (xato bo‘lsa e’lon yaratish yiqilmasin — xatoni log qil va qayta urinish navbatiga qo‘y).
- [ ] **5.5 Zaxira (fallback):** Meilisearch javob bermasa, qidiruv Prisma `contains` (insensitive) bilan nom/OEM bo‘yicha ishlasin.
- [ ] **5.6 Natijasiz qidiruvlarni yozib borish** (`SearchLog` yoki mavjud jadval): so‘rov matni, natija soni — sinonimlarni boyitish uchun asos. Shaxsiy ma’lumot yozilmasin.

**Qabul mezoni:** `npm run search:sync` ikki marta xatosiz o‘tadi; 4 xil yozuv bilan qidiruv natija beradi; Meilisearch konteynerini to‘xtatganda sayt xato bermasdan fallback bilan javob beradi.

---

### Bosqich 6 — Mustahkamlash va production

**Maqsad:** xavfsiz, kuzatiladigan, deploy qilinadigan holat.

**Vazifalar**
- [ ] **6.1 Xavfsizlik auditi:** har bir `route.ts` uchun jadval — *yo‘l | autentifikatsiya | rol | zod validatsiya | rate limit*. Bo‘shliqlarni yop. Kirish maydonlari zod bilan; sir ma’lumotlar (`TELEGRAM_BOT_TOKEN`, API kalitlar) mijoz bundle’iga tushmasin (`NEXT_PUBLIC_` prefiksini tekshir).
- [ ] **6.2 Pul maydonlari:** Bosqich 0 da `Float` topilgan bo‘lsa — `Int` (so‘m) / `Decimal` (USD) ga o‘tkazish uchun migratsiya rejasini taklif qil (foydalanuvchi ma’qullagach bajar).
- [ ] **6.3 Kurs xizmati:** CBU so‘rovi timeout bilan; natija Redis’da keshlanadi (~1 soat); xato bo‘lsa oxirgi muvaffaqiyatli kurs; admin qo‘lda kiritgan kurs ustun. Kurs yo‘q bo‘lsa e’lon yaratish aniq xato bilan to‘xtasin.
- [ ] **6.4 Docker/Nginx (prod):**
  - Dockerfile `standalone`; ishga tushganda `prisma migrate deploy` (alohida `migrate` xizmati yoki entrypoint).
  - Postgres/Redis/Meilisearch portlari **tashqariga ochilmaydi**; Redis parol, Meilisearch `MASTER_KEY`.
  - Nginx: HTTPS (certbot), `client_max_body_size 10m`, SSE joyi uchun `proxy_buffering off; proxy_http_version 1.1; proxy_read_timeout 3600s;`, to‘g‘ri `X-Forwarded-*` sarlavhalari. Auth kutubxonasi proksi orqasida ishlashi uchun `NEXTAUTH_URL`/`AUTH_TRUST_HOST` sozla.
  - `/api/health` bilan healthcheck; Postgres uchun `pg_dump` zaxira skripti (cron) va tiklash yo‘riqnomasi.
- [ ] **6.5 Testlar:** kamida — OTP, billing hisobi, top-up idempotentligi, `initData` tekshiruvi, `parseOfferPrice`, qidiruv normalizatsiyasi. (Ixtiyoriy: Playwright bilan 9-bo‘lim stsenariysi.)
- [ ] **6.6 Hujjatlar:** `README.md` (ishga tushirish 5 qadam), `.env.example` to‘liq, `docs/DEPLOY.md`.

**Qabul mezoni:** `npx tsc --noEmit && npm run lint && npm test && npm run build` yashil; `docker compose -f docker-compose.prod.yml config` xatosiz; xavfsizlik jadvalida "bo‘sh katak" qolmagan.

---

## 6. Kod yozish qoidalari

- TypeScript `strict`; `any` faqat izoh bilan. Tashqi kirishlar (API body, query, bot matni, CSV, Gemini javobi) — **zod** bilan tekshiriladi.
- Pul va balans: faqat `prisma.$transaction` ichida; hisob-kitob mantiqi `src/lib` da toza funksiyalar sifatida (testlanadigan).
- Avtorizatsiya **serverda**. Mijoz tekshiruvi faqat UX uchun.
- API xato formati bir xil: `{ "error": "<kod>", "message": "<foydalanuvchi uchun matn>" }`, to‘g‘ri HTTP status bilan.
- Foydalanuvchiga ko‘rinadigan matnlar o‘zbek (lotin); kod, o‘zgaruvchi va commit xabarlari ingliz tilida.
- Loglarda token, parol, OTP, `initData`, telefon/email to‘liq ko‘rinishda chiqmasin.
- Yangi fayl yaratishdan oldin shunga o‘xshash mavjud fayl bor-yo‘qligini qidir (dublikatni qaytarma).
- Sxema o‘zgarishi faqat migratsiya orqali; migratsiya fayllari commitga kiradi.

---

## 7. MVP’ga kirmaydi (hozir qilma)

Payme/Click ulash · sharh va reyting · push bildirishnoma · ko‘p tilli UI (faqat o‘zbek lotin) · SEO optimizatsiya · analitika dashboardi · mobil ilova · chat · yetkazib berish integratsiyasi · avtomatik to‘lov. Bu g‘oyalar yaxshi bo‘lishi mumkin, lekin MVP asosiy oqimidan keyin.

---

## 8. To‘xtab foydalanuvchidan so‘raladigan joylar

Quyidagilar uchun to‘xta va ushbu shaklda yoz: **nima kerak → qayerdan olinadi → qayerga qo‘yiladi → qanday tekshiriladi.** Shundan keyin mock/stub bilan davom et.

| Kerak | Qayerdan | Qayerga |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Telegram `@BotFather` → `/newbot` | `.env` |
| `GEMINI_API_KEY` | Google AI Studio | `.env` |
| `GOOGLE_CLIENT_ID/SECRET` | Google Cloud Console → OAuth (redirect URI: `<APP_URL>/api/auth/callback/google`) | `.env` |
| SMTP (host, port, user, pass) | Email provayder (bepul tarif: Brevo, Resend va h.k.; Gmail SMTP kunlik limitga ega) | `.env` |
| Domen + VPS | Foydalanuvchi | DNS A yozuvi, Nginx |
| HTTPS tunnel (dev, TMA sinovi uchun) | `cloudflared` yoki `ngrok` | `APP_URL` |
| Admin karta raqami | Foydalanuvchi | `/admin` sozlamalari (kodga emas) |
| Pul maydonlari migratsiyasiga ruxsat | Foydalanuvchi | — |

---

## 9. MVP qabul stsenariysi (end-to-end smoke test)

Hammasi ketma-ket xatosiz o‘tganda MVP tayyor:

1. `npm run dev:setup` → baza, migratsiya, seed; `/api/health` hammasi `ok`.
2. Sotuvchi email OTP orqali ro‘yxatdan o‘tadi, profilida mashina brendlarini (masalan, Chevrolet) tanlaydi, Telegramini bog‘laydi.
3. Sotuvchi 1 ta e’lonni qo‘lda, 20+ ta e’lonni CSV orqali qo‘shadi → e’lonlar qidiruvda ko‘rinadi.
4. Bepul limit tugagach haq yechiladi; balans yetmaydi → hamyon sahifasi → chek yuklanadi.
5. Admin `/admin` da chekni tasdiqlaydi (ikki marta bosib ham balans bir marta oshadi), valyuta kursini o‘zgartiradi.
6. Xaridor `[UZS | USD]` ni almashtiradi — sahifa yangilanmasdan narxlar o‘zgaradi.
7. Xaridor "kolodka" qidiradi (lotin, kirill, rus, jargon) — natijalar chiqadi.
8. Xaridor topilmagan detal uchun PartRequest qoldiradi → mos sotuvchiga Telegramdan xabar boradi.
9. Sotuvchi tugmani bosib narx yozadi → xaridorning ochiq sahifasida taklif **sahifa yangilanmasdan** paydo bo‘ladi.
10. Xaridor Telegram Mini App ichidan ochadi → avtomatik kirgan holda shu so‘rovni ko‘radi.

---

## 10. `PROGRESS.md` va yakuniy hisobot

Har vazifadan keyin `PROGRESS.md` ga qo‘sh:

```
## [Bosqich.Vazifa] Sarlavha — sana
- Nima qilindi:
- O‘zgargan fayllar:
- Tekshiruv (buyruq → natija):
- Ochiq muammolar / keyingi qadam:
```

Har bosqich oxirida foydalanuvchiga qisqa hisobot ber: nima tayyor, nima isbotlandi (buyruqlar natijasi), nima bloklangan (8-bo‘lim shaklida), keyingi bosqich rejasi. Taxminlaringni va ishonchsiz joylarni **ochiq** ayt.

---

## Ilova A — Muhit o‘zgaruvchilari (nomlarni kod bilan solishtir)

Quyidagi nomlar taxminiy. Haqiqiy nomlarni `grep -rhoE "process\.env\.[A-Z0-9_]+" src prisma scripts` bilan aniqla va `.env.example` ni shunga mos to‘ldir.

| O‘zgaruvchi | Izoh |
|---|---|
| `DATABASE_URL` | PostgreSQL ulanishi. Prod’da `securepassword` kabi namunaviy parol ishlatma |
| `REDIS_URL` | Redis (Pub/Sub, rate limit, OTP holati, bot holati, kurs keshi) |
| `MEILI_HOST`, `MEILI_MASTER_KEY` | Meilisearch |
| `NEXTAUTH_URL` / `AUTH_URL`, `NEXTAUTH_SECRET` / `AUTH_SECRET` | Auth kutubxonasi (v4 yoki v5 nomlari) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email OTP |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | Bot |
| `GEMINI_API_KEY` | CSV import AI |
| `APP_URL` | Jamoat HTTPS manzili (webhook, Mini App) |
| `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` | Seed uchun (agar parolli admin ishlatilsa) |

---

## Ilova B — Foydali buyruqlar

```bash
npm run db:up                      # postgres + redis + meili (dev)
npm run db:migrate                 # prisma migrate dev
npm run db:seed                    # katalog + admin
npm run dev                        # Next.js
npm run bot:dev                    # bot (long polling)
npm run search:sync                # Meilisearch indekslash
npx tsc --noEmit && npm run lint && npm test && npm run build   # tekshiruv to‘plami
```
