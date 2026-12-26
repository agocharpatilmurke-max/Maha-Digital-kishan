#!/bin/sh
# Database + encrypted uploads backup. Keep .env (MDK_FILE_KEY) separately: without it uploads cannot be read.
# Usage (from the project folder): sh scripts/backup.sh [folder]
set -eu
OUT="${1:-backups}/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --databases maha_digital_kisan' > "$OUT/db.sql"
docker compose exec -T app tar -C /var/lib/maha-digital-kisan -cf - uploads > "$OUT/uploads.tar"
echo "$OUT"
