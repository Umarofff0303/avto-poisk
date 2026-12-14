# Login va Auth.js v5 sozlamalari

## Google OAuth

1. Google Cloud Console’da OAuth 2.0 **Web application** client yarating yoki mavjud client’ni oching.
2. `Authorized JavaScript origins` ga lokal va production originlarni qo‘shing, masalan:
   - Lokal: `http://localhost:3000`
   - Production: `https://<APP_DOMAIN>`
3. `Authorized redirect URIs` ga aynan quyidagilarni qo‘shing:
   - Lokal (ilova qaysi portda ishlasa shu port): `http://localhost:3000/api/auth/callback/google`
   - Production: `https://<APP_DOMAIN>/api/auth/callback/google`
4. `.env` da `AUTH_GOOGLE_ID` va `AUTH_GOOGLE_SECRET` ni shu Web client qiymatlari bilan to‘ldiring. Kod `GOOGLE_CLIENT_ID` va `GOOGLE_CLIENT_SECRET` aliaslarini ham o‘qiydi.
5. Port, domen, `http/https` yoki callback path farq qilsa, Google `redirect_uri_mismatch` (400) qaytaradi. Authorized redirect URI ro‘yxatidagi qiymat so‘rov bilan aynan bir xil bo‘lishi kerak.

## Auth.js v5 host va session

- `AUTH_SECRET`: kamida 32 belgili tasodifiy secret.
- `AUTH_URL`: ilovaning canonical origini, masalan `https://<APP_DOMAIN>`.
- `AUTH_TRUST_HOST=true`: faqat reverse proxy `Host` va `X-Forwarded-Host` ni to‘g‘ri o‘rnatganda. Middleware ikkala hostni `AUTH_URL`, `APP_URL`, `NEXT_PUBLIC_APP_URL` yoki eski `NEXTAUTH_URL` dagi canonical domen bilan solishtiradi; mos kelmasa `/api/auth/*` so‘rovini rad etadi.
- Nginx’da `Host` va `X-Forwarded-Host` ni canonical domen bilan uzating. Mahalliy sinovda host va portni aynan ishlatayotgan origin bilan moslang.

Loyihada JWT session ishlatiladi. Session callback rolni har safar PostgreSQL `User` jadvalidan qayta o‘qiydi. Client session update rolni o‘zgartirmaydi. Adminning ilk web kirishi `/admin-login` orqali tasdiqlanadi; Google yoki email OTP admin rolini bermaydi. Admin shu akkauntga kirgach Profil bo‘limidan Telegramni bir martalik havola bilan ulashi mumkin. Shundan keyin botdagi Mini App o‘sha akkauntning `ADMIN` rolini oladi. Seller faqat tasdiqlangan `SELLER` roli bilan kabinetga kiradi.

### Yagona admin parolini sozlash

1. Server terminalida `npm run admin:setup` buyrug‘ini bajaring. U admin emailini so‘raydi (oldindan berilgan `umarovvv0303@gmail.com` boshlang‘ich qiymat sifatida ko‘rsatiladi) va parolni terminalda yashirin qabul qiladi.
2. Buyruq scrypt hashni faqat `.env.local` ga yozadi; parol terminalga qayta chiqmaydi. Serverni qayta ishga tushiring. Deploy serverida esa `ADMIN_LOGIN_EMAIL` va `ADMIN_PASSWORD_HASH` ni secret/environment sozlamalariga qo‘ying.
3. `ADMIN_PASSWORD_HASH` va `AUTH_SECRET`ni source control’ga yoki chatga joylamang. Parolni almashtirganda buyruqni yana ishga tushiring; oldingi admin sessiyasi bekor bo‘ladi.
4. Parol birinchi marta to‘g‘ri tasdiqlanganda sozlangan emaildagi hisob `ADMIN` bo‘lib yaratiladi/yuklanadi, boshqa `ADMIN` rolli hisoblar esa `BUYER` ga tushiriladi. Natijada bazada bitta admin qoladi.

## Email OTP

Quyidagilarni sozlang: `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT`, `EMAIL_SERVER_USER`, `EMAIL_SERVER_PASSWORD`, `EMAIL_FROM`. Gmail’da `EMAIL_SERVER_PASSWORD` — 2FA yoqilganda Google App Password bo‘lishi, jo‘natuvchi `EMAIL_FROM` esa tasdiqlangan alias bo‘lishi kerak; aks holda `EMAIL_FROM`ni bo‘sh qoldiring, tizim authenticated Gmail manzilidan foydalanadi. SMTP sozlanmagan bo‘lsa yoki yuborish xato bersa, muhitdan qat’i nazar API 503 qaytaradi. Muvaffaqiyatli SMTP javobi email inboxga yetkazilganini kafolatlamaydi: Spam/Junk papkasini ham tekshiring. OTP va email logga yozilmaydi.

## Tekshiruv

- Admin kirish sahifasi: `/admin-login`
- Provider ro‘yxati: `GET /api/auth/providers`
- Session: `GET /api/auth/session`
- Google redirect: browser’dan Google tugmasini bosing; callback URI Google Console’dagi ro‘yxat bilan aynan mos bo‘lishi kerak.
- Email delivery’ni browser’da tekshirish uchun haqiqiy test qabul qiluvchi email kerak; kod hech qachon console’da ko‘rsatilmaydi.
