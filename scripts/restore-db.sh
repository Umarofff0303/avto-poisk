#!/usr/bin/env bash
# ==============================================================================
# AvtoPoisk Database Restore Script
# Usage: ./scripts/restore-db.sh <path_to_backup.sql.gz>
# ==============================================================================
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Xatolik: Tiklash uchun zaxira fayl ko‘rsatilmadi."
  echo "Foydalanish: $0 backups/avtopoisk_YYYYMMDD_HHMMSS.sql.gz"
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Xatolik: Fayl topilmadi: ${BACKUP_FILE}"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

if [ -f "${PROJECT_ROOT}/.env" ]; then
  export $(grep -v '^#' "${PROJECT_ROOT}/.env" | grep -v '^$' | xargs -d '\n' 2>/dev/null || true)
fi

DB_USER="${POSTGRES_USER:-avtopoisk}"
DB_NAME="${POSTGRES_DB:-avtopoisk_db}"
CONTAINER_NAME="avtopoisk-postgres-1"

echo "DIQQAT: Ushbu amal mavjud bazani zaxira nusxasi bilan to‘liq almashtiradi!"
echo "Tiklanayotgan fayl: ${BACKUP_FILE}"

if docker ps --format '{{.Names}}' | grep -q "${CONTAINER_NAME}"; then
  echo "Konteyner orqali tiklanmoqda: ${CONTAINER_NAME}"
  gunzip -c "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}"
elif docker compose ps --services 2>/dev/null | grep -q "postgres"; then
  echo "Docker compose orqali tiklanmoqda..."
  gunzip -c "${BACKUP_FILE}" | docker compose exec -T postgres psql -U "${DB_USER}" -d "${DB_NAME}"
else
  echo "Host psql orqali tiklanmoqda..."
  PGPASSWORD="${POSTGRES_PASSWORD:-securepassword}" gunzip -c "${BACKUP_FILE}" | psql -h "${POSTGRES_HOST:-localhost}" -p "${POSTGRES_PORT:-5432}" -U "${DB_USER}" -d "${DB_NAME}"
fi

echo "Baza muvaffaqiyatli tiklandi!"
