# Cloudflare Security & Turnstile Sozlamalari (AvtoPoisk)

Loyiha kodi Cloudflare bilan ikki qatlamda ishlashga tayyorlangan:

## 1. Cloudflare Turnstile (Botlardan himoya — Login, Ro‘yxatdan o‘tish, OTP)
Ilova ichida `CLOUDFLARE_TURNSTILE_SECRET_KEY` va `NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY` sozlanganda, quyidagi sahifa va API’larda avtomatik Turnstile tekshiruvi yoqiladi:
- `/login` va `/register` (Kirish, Ro‘yxatdan o‘tish va Email OTP yuborish)
- `/admin-login` (Administrator kirishi)
- `/api/auth/send-otp` va `/api/auth/register`

Agar kalitlar bo‘sh qolsa (masalan, lokal test yoki domen ulanmasdan oldingi bosqichda), tizim foydalanuvchilarni bloklamaydi va oddiy rate-limiting bilan ishlaydi.

### Yoqish tartibi:
1. Cloudflare Dashboard -> **Turnstile** -> **Add Widget**.
2. Domenlar ro‘yxatiga saytingiz domenini (masalan, `avtopoisk.uz` yoki `13.239.85.220.nip.io`) va test uchun `localhost` ni qo‘shing.
3. Olingan `Site Key` va `Secret Key` ni server `.env` fayliga qo‘shing:
   ```env
   NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY="0x4AAA..."
   CLOUDFLARE_TURNSTILE_SECRET_KEY="0x4AAA..."
   ```
4. Docker ilovani qayta yig‘ib ishga tushiring (`./deploy.sh`).

## 2. Cloudflare DNS / Proxy / WAF (Custom domen ulanganda)
`nip.io` umumiy domen bo‘lgani uchun Cloudflare DNS proxy’siga qo‘shilmaydi. Doimiy domen (masalan `avtopoisk.uz`) ulanganda:
1. Cloudflare DNS’da `@` va `www` yozuvlarini AWS EC2 IP (`13.239.85.220`) ga **Proxied (to‘q sariq bulut)** qilib yo‘naltiring.
2. **SSL/TLS** -> **Full (strict)** rejimini yoqing.
3. **Security -> Bots -> Bot Fight Mode** va `/api/auth/*` hamda `/api/search` uchun **Rate Limiting** qoidalarini yoqing.
4. Backend (`src/middleware.ts`, `src/lib/auth.ts`, `/api/auth/*`) haqiqiy foydalanuvchi IP’sini olish uchun avtomatik ravishda `cf-connecting-ip` sarlavhasini o‘qiydi (`src/lib/request-ip.ts`).
5. AWS EC2 Security Group’da `80` va `443` portlarga faqat Cloudflare IP diapazonlaridan kirishga ruxsat bering (origin IP bypass’ning oldini olish uchun).
