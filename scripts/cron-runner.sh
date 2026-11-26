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
  set -a
  # Source .env safely
  source .env 2>/dev/null || true
  set +a
fi

CRON_SECRET="${CRON_SECRET:-cronsecretkeyminimum32characters}"
APP_URL_LOCAL="http://127.0.0.1:3000"
ACTION="${1:-all}"

sync_currency() {
  echo "💱 [$(date)] CBU Valyuta kursini yangilash boshlanmoqda..."
  RESPONSE=$(curl -fsS -X POST \
    -A "AvtoPoisk-CronRunner/1.0" \
    -H "x-cron-secret: ${CRON_SECRET}" \
    "${APP_URL_LOCAL}/api/currency/sync" 2>&1) || {
      echo "⚠️ Valyuta kursini yangilashda xatolik: ${RESPONSE:-nomalum}"
      return 1
    }
  echo "✅ Valyuta kursi yangilandi: ${RESPONSE}"
}

sync_meili_queue() {
  echo "🔍 [$(date)] Meilisearch Redis navbatini sinxronlash boshlanmoqda..."
  RESPONSE=$(curl -fsS -X POST \
    -A "AvtoPoisk-CronRunner/1.0" \
    -H "x-cron-secret: ${CRON_SECRET}" \
    "${APP_URL_LOCAL}/api/search/sync-queue" 2>&1) || {
      echo "⚠️ Meilisearch navbatini sinxronlashda xatolik: ${RESPONSE:-nomalum}"
      return 1
    }
  echo "✅ Meilisearch navbati tekshirildi: ${RESPONSE}"
}

run_db_backup() {
  echo "📦 [$(date)] PostgreSQL zaxira nusxasini olish boshlanmoqda..."
  "${SCRIPT_DIR}/backup-db.sh"
}

check_listing_freshness() {
  echo "📦 [$(date)] E'lonlar dolzarbligi eslatmasini yuborish boshlanmoqda..."
  RESPONSE=$(curl -fsS -X POST \
    -A "AvtoPoisk-CronRunner/1.0" \
    -H "x-cron-secret: ${CRON_SECRET}" \
    "${APP_URL_LOCAL}/api/listings/freshness-check" 2>&1) || {
      echo "⚠️ E'lonlar dolzarbligini tekshirishda xatolik: ${RESPONSE:-nomalum}"
      return 1
    }
  echo "✅ E'lonlar dolzarbligi tekshirildi: ${RESPONSE}"
}

case "${ACTION}" in
  currency)
    sync_currency
    ;;
  meili-queue)
    sync_meili_queue
    ;;
  freshness-check)
    check_listing_freshness
    ;;
  backup)
    run_db_backup
    ;;
  all)
    sync_currency || true
    sync_meili_queue || true
    check_listing_freshness || true
    run_db_backup || true
    ;;
  *)
    echo "Noma'lum buyruq: ${ACTION}. Mumkin bo'lgan parametrlar: currency, meili-queue, freshness-check, backup, all"
    exit 1
    ;;
esac

echo "✨ [$(date)] Cron vazifasi muvaffaqiyatli yakunlandi."
