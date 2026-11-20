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

Loyihada JWT session ishlatiladi. Session callback rolni har safar PostgreSQL `User` jadvalidan qayta o‘qiydi. Client session update rolni o‘zgartirmaydi. Seller roli Admin API authorization’idan o‘tmaydi.

## Email OTP

Quyidagilarni sozlang: `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT`, `EMAIL_SERVER_USER`, `EMAIL_SERVER_PASSWORD`, `EMAIL_FROM`. Production’da SMTP to‘liq sozlanmagan yoki yuborish muvaffaqiyatsiz bo‘lsa, API 503 qaytaradi; OTP yoki email logga yozilmaydi. Fixed/master OTP va passwordless demo login mavjud emas.

## Tekshiruv

- Provider ro‘yxati: `GET /api/auth/providers`
- Session: `GET /api/auth/session`
- Google redirect: browser’dan Google tugmasini bosing; callback URI Google Console’dagi ro‘yxat bilan aynan mos bo‘lishi kerak.
- Email delivery’ni browser’da tekshirish uchun haqiqiy test qabul qiluvchi email kerak; kod hech qachon console’da ko‘rsatilmaydi.
