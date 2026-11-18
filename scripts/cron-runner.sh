#!/bin/bash
# ==============================================================================
# AvtoPoisk Automated Maintenance & Cron Runner
# ==============================================================================
# Usage:
#   ./scripts/cron-runner.sh [currency|meili-queue|backup|all]
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "${SCRIPT_DIR}")"
cd "${PROJECT_ROOT}"

# Load .env if present
if [ -f .env ]; then
  # Export only valid environment variable lines (ignoring comments and empty lines)
  export $(grep -v '^#' .env | grep -v '^\s*$' | xargs -d '\n') 2>/dev/null || true
fi

CRON_SECRET="${CRON_SECRET:-cronsecretkeyminimum32characters}"
APP_URL_LOCAL="http://127.0.0.1:3000"
ACTION="${1:-all}"

sync_currency() {
  echo "💱 [$(date)] CBU Valyuta kursini yangilash boshlanmoqda..."
  RESPONSE=$(curl -fsS -X POST \
    -H "x-cron-secret: ${CRON_SECRET}" \
    "${APP_URL_LOCAL}/api/currency/sync" 2>&1) || {
      echo "⚠️ Valyuta kursini yangilashda xatolik: ${RESPONSE:-noma'lum}"
      return 1
    }
  echo "✅ Valyuta kursi yangilandi: ${RESPONSE}"
}

sync_meili_queue() {
  echo "🔍 [$(date)] Meilisearch Redis navbatini sinxronlash boshlanmoqda..."
  RESPONSE=$(curl -fsS -X POST \
    -H "x-cron-secret: ${CRON_SECRET}" \
    "${APP_URL_LOCAL}/api/search/sync-queue" 2>&1) || {
      echo "⚠️ Meilisearch navbatini sinxronlashda xatolik: ${RESPONSE:-noma'lum}"
      return 1
    }
  echo "✅ Meilisearch navbati tekshirildi: ${RESPONSE}"
}

run_db_backup() {
  echo "📦 [$(date)] PostgreSQL zaxira nusxasini olish boshlanmoqda..."
  "${SCRIPT_DIR}/backup-db.sh"
}

case "${ACTION}" in
  currency)
    sync_currency
    ;;
  meili-queue)
    sync_meili_queue
    ;;
  backup)
    run_db_backup
    ;;
  all)
    sync_currency || true
    sync_meili_queue || true
    run_db_backup || true
    ;;
  *)
    echo "Noma'lum buyruq: ${ACTION}. Mumkin bo'lgan parametrlar: currency, meili-queue, backup, all"
    exit 1
    ;;
esac

echo "✨ [$(date)] Cron vazifasi muvaffaqiyatli yakunlandi."
