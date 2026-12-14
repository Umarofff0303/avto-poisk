# AvtoPoisk 2050 — yakuniy hisobot

**Tekshirilgan versiya:** `acc889a` (`main`, `origin/main` dan 2 commit oldinda) va ushbu ishchi nusxadagi o‘zgarishlar. **Holat: QISMAN — lokal build va asosiy brauzer oqimlari PASS; release BLOCKED.**

## Versiya va ishchi nusxa

- ZIP ichidagi bir faylli prototip `/tmp/AvtoPoisk-Offline.html` ga ajratilib, vizual namuna sifatida ishlatildi. Arxivdagi fayl nomi `AvtoPoisk-Offline.html` edi.
- Ish boshida buyer/admin/seller bo‘yicha mavjud o‘zgartirishlar va untracked fayllar bor edi. Ular saqlandi; reset, clean, commit, push yoki deploy bajarilmadi. `.env` va Odoo konteynerlari o‘zgartirilmadi.
- “Oldin” rasmlari toza `acc889a` HEAD’dan olindi. Ular ish boshlangan paytdagi dirty worktree’ning aniq tasviri emas; bu farqni vizual taqqoslashda hisobga olish kerak.
- Yakuniy tekshiruv faqat izolyatsiyalangan lokal PostgreSQL/Redis/Meilisearch va production standalone buildda bajarildi. Masofadagi ishlab turgan host SHA’si tasdiqlanmadi.
- Lokal ishga tushirish uchun `avtopoisk-local-20261214` nomli alohida Docker volume’lar yaratildi; faqat shu yangi bo‘sh bazaga schema push va seed qilindi. Hozir `http://localhost:3000` dev server ishlayapti, health va avtomobil katalogi API’lari 200 qaytaradi. `.env.local` da admin parolining hash’i, lokal PostgreSQL’da seller parolining hash’i saqlangan; plaintext hisobotga yozilmadi.

## Natijalar

| O‘zgargan joy | Fayl | Sinov | Dalil | Holat |
|---|---|---|---|---|
| Xaridor bosh sahifasi, katalog, dialoglar, mobil navigatsiya va rasm yo‘q holati | `src/components/buyer/*`, `src/app/{page,catalog,garage,requests,listings}/`, `src/components/listings/*`, `src/components/requests/*` | Bosh sahifa, Cobalt/yil qidiruvi, hotspot kategoriyalari, fokus/escape, 360–1440 px responsivlik | [Brauzer QA](evidence/avtopoisk-2050/browser-qa-final.json), [E2E](evidence/avtopoisk-2050/e2e-final.json) | PASS — tekshirilgan qism |
| Xarita, pin tanlash va koordinata aniqligi | `src/components/map/*`, `src/app/api/map/`, `src/app/api/search/` | Haqiqiy tile yuklandi; ro‘yxatdagi do‘kon/e’lon tanlovi xaritada aks etdi; taxminiy manzil matni ko‘rindi | [E2E dalili](evidence/avtopoisk-2050/e2e-final.json), [xarita rasmi](evidence/avtopoisk-2050/after-catalog-map.png) | PASS |
| Sotuvchi kabineti, sahifalash va narx tahriri | `src/components/seller/*`, `src/app/seller/listings/`, `src/app/seller/listings/new/` | 48 e’lon: 40 + 8; narx UI orqali PATCH qilindi, DB’da saqlandi va qaytarildi; 390×844 da overflow yo‘q | [Sotuvchi oqimi](evidence/avtopoisk-2050/seller-inventory-flow.json), [mobil rasm](evidence/avtopoisk-2050/after-seller-inventory-mobile.png) | PASS — asosiy inventar mezoni |
| Xaridor so‘rovi → sotuvchi taklifi → xaridorda jonli javob | `src/app/api/requests/`, `src/app/requests/`, `src/components/requests/` | Ikki alohida sessiya; so‘rov UI’dan yaratildi, sotuvchi o‘sha ID’da taklif berdi, xaridor sahifasi SSE orqali yangilandi, DB’da bitta taklif qoldi | [X1 dalili](evidence/avtopoisk-2050/request-offer-flow.json), [xaridor ekrani](evidence/avtopoisk-2050/after-request-offer-390.png) | PASS |
| Lokal ADMIN va SELLER parolli login | `src/components/auth/AuthScreen.tsx`, `src/lib/auth.ts` | Seed qilingan hisoblar bilan login formasi ishladi; sessiya ADMIN `/admin`, SELLER `/seller/listings` sahifasiga bordi; parollar scrypt hash ko‘rinishida saqlandi | [Role login dalili](evidence/avtopoisk-2050/local-role-login.json) | PASS |
| Admin ish maydoni, modullar va ruxsatlar | `src/app/admin/`, `src/app/api/admin/`, `src/components/admin/*` | BUYER/SELLER/ADMIN sahifalari tekshirildi; Seller admin API’dan 403 oldi; admin screenshotlar olindi | [E2E dalili](evidence/avtopoisk-2050/e2e-final.json), [role rasmlari](evidence/avtopoisk-2050/role-screenshots-final.json) | BLOCKED — moderatsiya qarori saqlanadigan backend yo‘q |
| Rang, klaviatura fokusi va Telegram safe area | `src/app/globals.css`, `src/app/admin/admin.css`, `src/components/ui/*`, `src/context/TelegramContext.tsx` | Fokus 2 px `#406493`; Telegram shim’da yuqori/pastki inset 30/28 px; dialog Escape va fokusni qaytarish tekshirildi | [QA dalili](evidence/avtopoisk-2050/browser-qa-final.json), [Telegram rasmi](evidence/avtopoisk-2050/after-telegram-safe-area-390.png) | PASS — tekshirilgan qism |
| Bog‘liqliklar va build | `package.json`, `package-lock.json` | Oddiy `npm ci`, lint, types, unit tests, production build o‘tdi; audit natijasi alohida qayd etildi | Quyidagi buyruqlar | BLOCKED — production auditda 4 ta HIGH |

## Qabul ssenariylari

| ID | Natija | Dalil yoki yetishmayotgan tekshiruv |
|---|---|---|
| B1 | PASS | 3 hotspot to‘g‘ri kategoriya route’iga bordi; matnli kategoriya yo‘llari mavjud. |
| B2 | BLOCKED | Cobalt/yil filtri va xarita-ro‘yxat tanlovi o‘tdi; hudud/narx filtri bilan browser Back holatini to‘liq qayta tiklash sinovi yo‘q. |
| B3 | BLOCKED | VIN va kamera/rasm qidiruvi hamda ruxsat rad etilishi brauzerda qayta sinovdan o‘tmadi. |
| B4 | BLOCKED | Suratsiz e’lon va tafsilotda “Rasm mavjud emas” tekshirildi; uzun nom va kelishiladigan narx holati to‘liq sinovdan o‘tmadi. |
| B5 | BLOCKED | Saralanganlar va valyuta almashinuvi uchun yakuniy brauzer ssenariysi dalili yo‘q. |
| X1 | PASS | Ikki sessiya bitta request ID ishlatdi; taklif buyer sahifasida jonli paydo bo‘ldi va bir marta saqlandi. |
| S1 | BLOCKED | 48 yozuvli sahifalash va muvaffaqiyatli narx saqlash PASS; mavjudlik, server xatosida rollback va xaridor indeksida aks etish to‘liq tekshirilmagan. |
| S2 | BLOCKED | Yangi e’lon yaratish, importdagi xato qatorlar va to‘lovni ajratish brauzerda yakuniy E2E qilinmadi. |
| A1 | BLOCKED | Ariza/API ruxsatlari va admin ekranlari ko‘rildi; moderatsiyani tasdiqlash/rad etish hamda qayta yuklanganda qaror saqlanishi yo‘q. |
| R1 | BLOCKED | Buyer, Seller va Admin sessiyalari hamda Seller uchun 403 tekshirildi; mehmonning to‘liq ruxsat/navbat ssenariysi qolgan. |
| M1 | PASS | Buyer/Seller/Admin × 360, 390, 768, 1280, 1440 px: 15 holatda gorizontal overflow yo‘q. 360 px dialoglar Escape va fokus qaytarishni o‘tdi. |
| M2 | BLOCKED | Telegram WebApp shim va safe area o‘lchandi; klaviatura va browser Back bilan barcha yo‘llar to‘liq tekshirilmagan. |
| E1 | BLOCKED | Tekshirilgan sahifalarda runtime/HTTP 5xx yo‘q, Seller admin API 403; offline, sekin javob, 401 va 5xx qayta urinish holatlari to‘liq qo‘zg‘atilmadi. |

### Admin moderatsiyasi — aniq blocker

`ListingStatus` enumida `PENDING` yo‘q (`DRAFT`, `ACTIVE`, `SOLD`, `REJECTED`, `INACTIVE` bor). `GET /api/admin/listings` faqat o‘qiydi; holatni o‘zgartiradigan PATCH/qaror endpointi mavjud emas. Shuning uchun faol yoki qoralama e’lonlarni “ko‘rib chiqish navbati” sifatida ko‘rsatmadim. A1’ni bajarish uchun moderatsiya holatining amaldagi semantikasi va migratsiyaga mos backend oqimi kerak.

## Buyruqlar va audit

| Buyruq | Natija |
|---|---|
| Izolyatsiyalangan `npm ci` (peer-dependency bypasssiz) | PASS |
| `npm run lint` | PASS — 0 xato/ogohlantirish; Next.js `next lint` eskirish xabari bor. |
| `npx tsc --noEmit` | PASS — 0 xato. |
| `npm test` | PASS — 46 fayl, 303 test. |
| `npm run build` | PASS — Next.js 15.5.29 production build. |
| `npm run test:e2e` | PASS — local DB bilan BUYER/SELLER/ADMIN, 26 route/redirect, qidiruv, xarita, providerlar va ruxsatlar. |
| Playwright browser QA | PASS — 15 viewport/rol holati; console runtime xatosi va tekshirilgan route’larda 5xx yo‘q. |
| X1 ikki sessiya brauzer sinovi | PASS — yuqoridagi alohida dalil. |
| `git diff --check` | PASS. |
| `npm audit` | BLOCKED — jami 15: 4 HIGH, 11 MODERATE, 0 CRITICAL. |
| `npm audit --omit=dev` | BLOCKED — 4 HIGH, 0 CRITICAL: `@auth/core`, `@auth/prisma-adapter`, `next-auth`, `nodemailer`. |
| `npm audit fix --dry-run` | Mos, xavfsiz patch taklif qilmadi; `next-auth` taklifi major almashuv. Major auth/mail yangilanishi bu ishda qo‘llanmadi. |

## Oldin / keyin rasmlar

Oldin rasmlari `acc889a` clean HEAD’dan. Keyin rasmlari yakuniy production standalone builddan olingan. Har bir juftlik bir xil rol, route va viewportni ko‘rsatadi.

### Desktop — 1440×1000

| Xaridor | Sotuvchi |
|---|---|
| **Oldin**<br>![Xaridor oldin desktop](evidence/avtopoisk-2050/before-head-buyer-desktop.png) | **Keyin**<br>![Xaridor keyin desktop](evidence/avtopoisk-2050/after-buyer-desktop.png) |
| **Oldin**<br>![Sotuvchi oldin desktop](evidence/avtopoisk-2050/before-head-seller-desktop.png) | **Keyin**<br>![Sotuvchi keyin desktop](evidence/avtopoisk-2050/after-seller-desktop.png) |

| Admin oldin | Admin keyin |
|---|---|
| ![Admin oldin desktop](evidence/avtopoisk-2050/before-head-admin-desktop.png) | ![Admin keyin desktop](evidence/avtopoisk-2050/after-admin-desktop.png) |

### Mobil — 390×844

| Xaridor | Sotuvchi |
|---|---|
| **Oldin**<br>![Xaridor oldin mobil](evidence/avtopoisk-2050/before-head-buyer-mobile.png) | **Keyin**<br>![Xaridor keyin mobil](evidence/avtopoisk-2050/after-buyer-mobile.png) |
| **Oldin**<br>![Sotuvchi oldin mobil](evidence/avtopoisk-2050/before-head-seller-mobile.png) | **Keyin**<br>![Sotuvchi keyin mobil](evidence/avtopoisk-2050/after-seller-mobile.png) |

| Admin oldin | Admin keyin |
|---|---|
| ![Admin oldin mobil](evidence/avtopoisk-2050/before-head-admin-mobile.png) | ![Admin keyin mobil](evidence/avtopoisk-2050/after-admin-mobile.png) |

Qo‘shimcha dalillar: [avtomobil oynasi 360 px](evidence/avtopoisk-2050/after-vehicle-dialog-360.png), [so‘rov oynasi 360 px](evidence/avtopoisk-2050/after-request-dialog-360.png), [suratsiz detal](evidence/avtopoisk-2050/after-no-image-detail-390.png), [xarita](evidence/avtopoisk-2050/after-catalog-map.png), [garaj](evidence/avtopoisk-2050/after-garage.png), [48 e’lonli seller inventari](evidence/avtopoisk-2050/after-seller-inventory-mobile.png), [X1 javobi](evidence/avtopoisk-2050/after-request-offer-390.png).

## Release va git holati

- Commit, push va deploy qilinmadi; production ma’lumotlari o‘zgartirilmadi.
- Release’dan oldin A1 holat workflow’i va production dependency auditini hal qilish, so‘ng yangi buildda Buyer qidiruv→e’lon, Seller narx/taklif, Admin qaror yo‘llarini qayta tekshirish kerak.
- Rollback: chiqarishdan oldin tasdiqlangan build va Git SHA’ni qayd etish; deploydan keyingi smoke testda yo‘l buzilsa, shu build/SHA’ga qaytish; qaytgach ayni uch asosiy oqimni qayta tekshirish.
- Yakuniy git holati: `main`, HEAD `acc889a`, `origin/main` dan 2 commit oldinda; 0 staged, 75 tracked unstaged, 64 untracked fayl. Hisob dalil fayllari va avvaldan mavjud ishlarni ham qamrab oladi.
- Ish boshidagi foydalanuvchi o‘zgarishlari bekor qilinmadi.
