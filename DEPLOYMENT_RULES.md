# AvtoPoisk Doimiy Qoidasi: Git & Auto-Deployment Protokoli

> [!IMPORTANT]
> Ushbu qoida loyiha davomida qat'iy saqlanishi shart va hech qachon buzilmasligi kerak!

## 1. Tushunarli va Qaytarib Olishga Qulay Commit Xabarlari (Clear & Reversible Git Commits)
- Har bir Git commit uchun aniq, batafsil va tushunarli izoh yoziladi.
- Nima o'zgargani va nima uchun o'zgargani ko'rsatiladi (masalan: `feat: ...`, `fix: ...`, `refactor: ...` va o'zbekcha aniq tavsif).
- Agar foydalanuvchiga biron bir o'zgarish yoqmay qolsa, commit tarixi orqali bemalol kerakli nuqtaga qaytish (`git checkout`, `git revert`) imkoni ta'minlanadi.

## 2. GitHub Push -> AWS EC2 Avtomatik Yangilanish (Zero-Downtime Auto-Deploy)
- Har safar GitHub `main` tarmog'iga push qilinganda:
  - GitHub Actions (`.github/workflows/deploy.yml`) avtomatik ravishda TypeCheck va testlarni o'tkazadi.
  - Testlar muvaffaqiyatli o'tgach, AWS EC2 (`13.239.85.220`) serveriga xavfsiz SSH orqali ulanadi.
  - Eng so'nggi kodni `git pull origin main` orqali yuklab oladi.
  - Docker app konteynerini (`docker compose -f docker-compose.prod.yml build app`) yangilab, PostgreSQL va Redis'ni to'xtatmagan holda (zero-downtime) qayta ishga tushiradi.
  - Tizim salomatligini (`/api/health`) tekshiradi.

## 3. Lokal Tezkor Skript (`scripts/deploy-sync.sh`)
- Agar lokal terminaldan bir tugma bilan test + push + server deploy bajarmoqchi bo'lsangiz:
  ```bash
  ./scripts/deploy-sync.sh "aniq va tushunarli commit xabari"
  ```
  ushbu skript lokal tekshiradi, push qiladi va serverda ham xuddi shu jarayonni ishga tushiradi.
