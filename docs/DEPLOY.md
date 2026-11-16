# AvtoPoisk — Production Deploy va Sozlash Qo‘llanmasi

Ushbu qo‘llanma **AvtoPoisk** tizimini Linux (Ubuntu 22.04 / 24.04 LTS) serverida to‘liq production rejimida ishga tushirish, xavfsizlikni ta’minlash, SSL sertifikatlarini o‘rnatish va ma’lumotlar bazasini avtomatik zaxiralash bo‘yicha to‘liq ko‘rsatmalarni o‘z ichiga oladi.

---

## 1. Tizim talablari va old shartlar

- **Server:** Ubuntu 22.04 LTS yoki 24.04 LTS (kamida 2 vCPU, 4GB RAM, 20GB SSD)
- **Domen:** Rasmiy domen (masalan, `avtopoisk.uz` va `www.avtopoisk.uz`), DNS A yozuvlari VPS IP-manziliga yo‘naltirilgan bo‘lishi shart.
- **O‘rnatilgan bo‘lishi kerak:**
  ```bash
  sudo apt update && sudo apt install -y git curl wget gzip
  ```
- **Docker & Docker Compose v2:**
  ```bash
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER
  newgrp docker
  ```

---

## 2. Loyihani yuklab olish va .env sozlash

```bash
git clone https://github.com/your-org/avtopoisk.git /opt/avtopoisk
cd /opt/avtopoisk
cp .env.example .env
nano .env
```

### Muhim o‘zgaruvchilarni to‘ldiring:

| O‘zgaruvchi | Tavsif | Namuna qiymat |
|---|---|---|
| `DATABASE_URL` | PostgreSQL ulanishi | `postgresql://avtopoisk:<KUCHLI_PAROL>@postgres:5432/avtopoisk_db?schema=public` |
| `POSTGRES_PASSWORD` | PostgreSQL paroli | 32 belgili tasodifiy parol |
| `REDIS_PASSWORD` | Redis autentifikatsiya paroli | 32 belgili tasodifiy parol |
| `AUTH_SECRET` | NextAuth v5 JWT shifrlash kaliti | `openssl rand -base64 32` |
| `CRON_SECRET` | Valyuta kursi sinxronizatsiyasi uchun sir kalit | `openssl rand -hex 24` |
| `NEXT_PUBLIC_APP_URL` | Rasmiy HTTPS manzili | `https://avtopoisk.uz` |
| `AUTH_URL` | NextAuth yo‘naltirish manzili | `https://avtopoisk.uz` |
| `TELEGRAM_BOT_TOKEN` | @BotFather dan olingan bot tokeni | `123456789:ABCdefGHIjkl...` |
| `TELEGRAM_WEBHOOK_SECRET`| Webhook xavfsizlik tokeni | `openssl rand -hex 20` |
| `MEILISEARCH_MASTER_KEY`| Meilisearch xavfsizlik kaliti | `openssl rand -hex 16` |
| `GEMINI_API_KEY` | Google AI Studio dan CSV tahlil kaliti | `AIzaSy...` |

---

## 3. SSL Sertifikati (Let's Encrypt & Certbot)

Dastlabki sertifikatni olish uchun:

```bash
# Vaqtinchalik Nginx certbot papkalarini yaratish
mkdir -p ./certbot_www

# Certbot orqali sertifikat olish (standalone yoki webroot)
sudo apt install -y certbot
sudo certbot certonly --standalone -d avtopoisk.uz -d www.avtopoisk.uz
```

Sertifikatlar `/etc/letsencrypt/live/avtopoisk.uz/` papkasiga joylashtirilgach, `docker-compose.prod.yml` dagi `certbot_certs` jildiga ulanadi.

---

## 4. Tizimni Docker Compose orqali ishga tushirish

AvtoPoisk bitta buyruq bilan barcha xizmatlarni (Postgres, Redis, Meilisearch, Next.js App, Nginx) tartibli ishga tushiradi:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### Ishga tushish tartibi:
1. `postgres` xizmati ko‘tariladi va healthcheck o‘tadi.
2. `migrate` xizmati `npx prisma migrate deploy` ni avtomatik bajarib, bazaga so‘nggi sxemalarni yozadi.
3. `redis` va `meilisearch` parollar bilan xavfsiz ishga tushadi.
4. `app` (Next.js standalone) ishga tushib, `/api/health` tekshiruvidan muvaffaqiyatli o‘tadi.
5. `nginx` port 80 va 443 ni ochadi.

### Holatni tekshirish:
```bash
docker compose -f docker-compose.prod.yml ps
curl -I https://avtopoisk.uz/api/health
```

---

## 5. Meilisearch indekslarini sinxronlash va Telegram Webhook

Konteynerlar ishga tushgach, avto ehtiyot qismlar katalogini Meilisearch ga indekslang:

```bash
docker compose -f docker-compose.prod.yml exec app npm run search:sync
```

Telegram bot webhookini o‘rnating:
```bash
docker compose -f docker-compose.prod.yml exec app npm run bot:webhook
```

---

## 6. Avtomatlashtirish: Valyuta kursi va zaxiralash (Cron)

### A) Valyuta kursini kunlik yangilash (CBU API)
Har kuni ertalab soat 06:00 da yangilash uchun crontab ga qo‘shing (`crontab -e`):

```bash
0 6 * * * curl -s -X POST -H "Authorization: Bearer <SIZNING_CRON_SECRET>" https://avtopoisk.uz/api/currency/sync > /dev/null
```

### B) PostgreSQL ma’lumotlar bazasini avtomatik zaxiralash
Har kuni tungi soat 03:00 da `scripts/backup-db.sh` orqali zaxira olinadi va 7 kundan eski nusxalar avtomatik tozalanadi:

```bash
0 3 * * * /opt/avtopoisk/scripts/backup-db.sh >> /var/log/avtopoisk_backup.log 2>&1
```

---

## 7. Zaxiradan tiklash (Disaster Recovery)

Agar ma’lumotlar bazasini zaxiradan tiklash kerak bo‘lsa:

```bash
# 1. Zaxira faylini tanlang
BACKUP_FILE="./backups/avtopoisk_db_20261116_030000.sql.gz"

# 2. Bazani tiklang
gunzip -c "${BACKUP_FILE}" | docker compose -f docker-compose.prod.yml exec -T postgres psql -U avtopoisk -d avtopoisk_db

# 3. Meilisearch qidiruv indekslarini qayta sinxronlang
docker compose -f docker-compose.prod.yml exec app npm run search:sync
```

---

## 8. Ishonchlilik va nosozliklarni bartaraf etish (Troubleshooting)

- **Konteynerlar jurnali (loglar):**
  ```bash
  docker compose -f docker-compose.prod.yml logs -f app
  docker compose -f docker-compose.prod.yml logs -f nginx
  ```
- **SSE oqimi uzilsa:** Nginx konfiguratsiyasida `/api/requests/.*/stream` uchun `proxy_buffering off;` va `proxy_read_timeout 3600s;` sozlanganiga ishonch hosil qiling.
- **TMA avto-login ishlamasa:** BotFather orqali Mini App URL manzili aniq `https://avtopoisk.uz` ekani va bot tokeni `.env` ga to‘g‘ri kiritilganini tekshiring.
