#!/bin/sh
# Starts a TEST copy (GitHub Codespaces or any computer with Docker). Not for real customers.
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then
  cat > .env <<ENV
DOMAIN=localhost
DB_ROOT_PASSWORD=$(openssl rand -hex 16)
MDK_DB_PASSWORD=$(openssl rand -hex 16)
MDK_FILE_KEY=$(openssl rand -base64 32)
ENV
fi
URL=http://localhost:8080
if [ -n "${CODESPACE_NAME:-}" ]; then
  URL="https://${CODESPACE_NAME}-8080.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
fi
cat > ci.yml <<YML
services:
  app:
    ports: ["8080:8080"]
    environment:
      MDK_BASE_URL: $URL
YML
i=0
until docker info >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 30 ] || { echo "Docker did not start"; exit 1; }; sleep 2; done
docker compose -f docker-compose.yml -f ci.yml up -d --build db app
i=0
# 404 for an unknown card means the app can reach the database
until [ "$(curl -s -o /dev/null -w '%{http_code}' 'http://localhost:8080/api/verify?id=x')" = 404 ]; do
  i=$((i+1)); [ $i -lt 90 ] || { docker compose logs --tail=80 app db; exit 1; }; sleep 4
done
echo "App is ready: $URL"
