#!/bin/bash
# ==============================================================================
# AvtoPoisk Database Backup Script (PostgreSQL 16)
# ==============================================================================
# Usage:
#   ./scripts/backup-db.sh
# Cron example (Daily at 03:00 AM):
#   0 3 * * * /home/user/Avto\ Poisk/scripts/backup-db.sh >> /var/log/avtopoisk_backup.log 2>&1
# ==============================================================================

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/avtopoisk_db_${TIMESTAMP}.sql.gz"
RETENTION_DAYS=7

mkdir -p "${BACKUP_DIR}"

echo "📦 [$(date)] AvtoPoisk bazasini zaxiralash boshlandi..."

# Determine if running via docker compose or local postgres
if docker compose ps postgres &>/dev/null; then
  echo "🐳 Docker konteyneri orqali pg_dump ishga tushirilmoqda..."
  docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-avtopoisk}" "${POSTGRES_DB:-avtopoisk_db}" | gzip > "${BACKUP_FILE}"
elif command -v pg_dump &>/dev/null && [ -n "${DATABASE_URL:-}" ]; then
  echo "🔌 Mahalliy pg_dump orqali DATABASE_URL dan nusxa olinmoqda..."
  pg_dump "${DATABASE_URL}" | gzip > "${BACKUP_FILE}"
else
  echo "🐳 Standart docker compose prod orqali nusxa olinmoqda..."
  docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U "${POSTGRES_USER:-avtopoisk}" "${POSTGRES_DB:-avtopoisk_db}" | gzip > "${BACKUP_FILE}"
fi

FILESIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "✅ [$(date)] Zaxira nusxasi muvaffaqiyatli yaratildi: ${BACKUP_FILE} (${FILESIZE})"

# Delete backups older than RETENTION_DAYS
echo "🧹 ${RETENTION_DAYS} kundan eski zaxira nusxalari tozalanmoqda..."
find "${BACKUP_DIR}" -name "avtopoisk_db_*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete || true
echo "✨ Zaxira jarayoni yakunlandi."
