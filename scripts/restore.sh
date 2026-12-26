#!/bin/sh
# Usage: sh scripts/restore.sh backups/<folder>   (overwrites current data)
set -eu
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD"' < "$1/db.sql"
docker compose exec -T app tar -C /var/lib/maha-digital-kisan -xf - < "$1/uploads.tar"
echo restored
