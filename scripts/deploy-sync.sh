#!/bin/bash
# ==============================================================================
# AvtoPoisk Auto-Push to GitHub & Auto-Deploy to AWS EC2
# ==============================================================================
# Usage:
#   ./scripts/deploy-sync.sh ["commit xabari"]
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "${SCRIPT_DIR}")"
cd "${PROJECT_ROOT}"

COMMIT_MSG="${1:-auto: yangilanishlar va sozlamalar sinxronlandi}"
EC2_HOST="13.239.85.220"
EC2_USER="ubuntu"
PEM_KEY="/home/umarov-baxtiyor/Downloads/AvtoPoisk-key.pem"

echo "=================================================="
echo "🚀 1. GITHUB'GA TEKSHIRISH VA AUTO-PUSH"
echo "=================================================="

# Ensure tests and typecheck pass before pushing
echo "🧪 TypeCheck va testlarni tekshirish..."
npx tsc --noEmit
npm test

# Check if there are changes
if [ -n "$(git status --porcelain)" ]; then
  echo "📝 O'zgarishlar mavjud. GitHub'ga push qilinmoqda..."
  git add .
  git commit -m "${COMMIT_MSG}"
  git push origin main
  echo "✅ GitHub'ga muvaffaqiyatli yuklandi!"
else
  echo "ℹ️ Yangi o'zgarishlar yo'q. Faqat server holati tekshiriladi."
fi

echo ""
echo "=================================================="
echo "☁️ 2. AWS EC2 SERVERDA JONLI YANGILASH (DEPLOY)"
echo "=================================================="

if [ ! -f "${PEM_KEY}" ]; then
  echo "⚠️ SSH kalit topilmadi: ${PEM_KEY}"
  exit 1
fi

chmod 400 "${PEM_KEY}"

ssh -A -i "${PEM_KEY}" "${EC2_USER}@${EC2_HOST}" bash -s << 'EOF'
  set -e
  cd /home/ubuntu/avto-poisk

  echo "📥 Serverda eng so'nggi kod olinmoqda (git pull)..."
  git pull origin main

  # Chek papkalarini va huquqlarni to'g'rilash (Task 1)
  mkdir -p storage/receipts public/uploads
  if [ -d private-storage/receipts ]; then
    cp -r private-storage/receipts/* storage/receipts/ 2>/dev/null || true
    rm -rf private-storage
  fi
  sudo chown -R 1001:1001 storage public/uploads
  sudo chmod 755 storage public/uploads
  sudo chmod 750 storage/receipts

  echo "🔨 App konteynerini qayta build qilish..."
  sudo docker compose -f docker-compose.prod.yml build app

  echo "🔄 Yangi app konteynerini ishga tushirish (Zero-downtime)..."
  sudo docker compose -f docker-compose.prod.yml up -d --no-deps app

  echo "🩺 Tizim holati tekshirilmoqda..."
  sleep 4
  curl -s http://127.0.0.1:3000/api/health || curl -s https://13.239.85.220.nip.io/api/health
  echo ""
  echo "✅ Serverda yangilanish muvaffaqiyatli yakunlandi!"
EOF

echo ""
echo "=================================================="
echo "🎉 Hammasi tayyor! Jonli HTTPS sayt: https://13.239.85.220.nip.io"
echo "=================================================="
