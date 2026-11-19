#!/bin/bash
# ==============================================================================
# AvtoPoisk Production Deployment Script
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}"

echo "🚀 [$(date)] AvtoPoisk avtomatik yangilash boshlandi..."

# 1. Pull latest commits from GitHub main
echo "📥 GitHub main tarmog'idan eng so'nggi kod olinmoqda..."
git pull origin main

# 2. Ensure storage and upload permissions
mkdir -p storage/receipts public/uploads
chmod 750 storage/receipts 2>/dev/null || true

# 3. Run database migrations
echo "📦 Ma'lumotlar bazasi migratsiyalari tekshirilmoqda va bajarilmoqda..."
docker compose -f docker-compose.prod.yml run --rm --build migrate || {
  echo "⚠️ Migrator xizmati ishga tushmadi, davom etilmoqda..."
}

# 4. Rebuild app container
echo "🔨 Yangilangan kod bilan Docker konteyneri qurilmoqda..."
docker compose -f docker-compose.prod.yml build app

# 5. Zero-downtime recreate app container (DB va Redis o'chirilmaydi)
echo "🔄 Konteyner qayta ishga tushirilmoqda..."
docker compose -f docker-compose.prod.yml up -d --no-deps app

# 5. Clean up dangling images
docker image prune -f

# 6. Verify health with retry loop
echo "🩺 Jonli holat tekshirilmoqda..."
SUCCESS=0
for i in {1..25}; do
  if curl -fsS http://127.0.0.1:3000/api/health > /dev/null 2>&1; then
    echo "✅ Tizim muvaffaqiyatli ishga tushdi ($i-urinishda)!"
    SUCCESS=1
    break
  fi
  echo "Konteyner yuklanmoqda ($i/25)..."
  sleep 2
done

if [ "$SUCCESS" -ne 1 ]; then
  echo "❌ Xatolik: Konteyner 50 soniya ichida sog'lom holatga o'tmadi!"
  docker compose -f docker-compose.prod.yml logs --tail=50 app
  exit 1
fi

curl -fsS http://127.0.0.1:3000/api/health
echo ""
echo "✅ [$(date)] AWS EC2 serverida yangilanish muvaffaqiyatli yakunlandi!"
