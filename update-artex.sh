#!/bin/bash
set -e

INSTALL_ID="b7a48bbb-bab0-4213-8198-d89abd0c4995"
VERSION_ID="36522478-1de5-41a1-9851-fb477794a2b7"
DATA_DIR="/home/hacker/tools/ai/CyberStrikeAI/data/plugins/${INSTALL_ID}/data/artex/app-data"
NETWORK="csai-p-b7a48bbb-bab0-4213-8198-d89abd0c4995_default"
ARTEX_NAME="csai-p-2b5de2d30b66e851fba5a561-f025eaf99d"
POSTGRES_NAME="csai-p-2b5de2d30b66e851fba5a561-a942b37ccf"
SECRET_KEY_FILE="/home/hacker/tools/ai/CyberStrikeAI/data/plugins/${INSTALL_ID}/artex-secret.key"

# Load or generate secret key (must persist across restarts)
if [ -f "$SECRET_KEY_FILE" ]; then
    SECRET_KEY=$(cat "$SECRET_KEY_FILE")
else
    SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
    echo "$SECRET_KEY" > "$SECRET_KEY_FILE"
fi

echo "Using ARTEX_SECRET_KEY: $SECRET_KEY"

# Pull latest image
docker pull ghcr.io/baarai/artex:latest

# Stop and remove old containers
docker stop "$ARTEX_NAME" 2>/dev/null || true
docker rm "$ARTEX_NAME" 2>/dev/null || true
docker stop "$POSTGRES_NAME" 2>/dev/null || true
docker rm "$POSTGRES_NAME" 2>/dev/null || true

# Start postgres
docker run -d \
  --name "$POSTGRES_NAME" \
  --memory=512m \
  --pids-limit=128 \
  --network "$NETWORK" \
  --volume 8ab141dc3c0adbaf4725105b503166dc3ff106fdd15270c5105fe37d55409847:/var/lib/postgresql/data \
  --label "io.csai.plugin.install=${INSTALL_ID}" \
  --label "io.csai.plugin.version=${VERSION_ID}" \
  -e "POSTGRES_DB=artex" \
  -e "POSTGRES_USER=artex" \
  -e "POSTGRES_PASSWORD=test" \
  postgres:16-alpine

# Wait for postgres to be ready
sleep 5

# Start ARTEX with persistent secret key
docker run -d \
  --name "$ARTEX_NAME" \
  --memory=4g \
  --pids-limit=512 \
  --publish 127.0.0.1:32781:8787 \
  --network "$NETWORK" \
  -v "${DATA_DIR}:/app/data:rw" \
  --label "io.csai.plugin.install=${INSTALL_ID}" \
  --label "io.csai.plugin.version=${VERSION_ID}" \
  -e "TZ=Asia/Shanghai" \
  -e "ARTEX_EVENT_BUS=memory" \
  -e "ARTEX_ALLOW_UNISOLATED=1" \
  -e "ARTEX_PG_DSN=postgres://artex:test@postgres:5432/artex?sslmode=disable" \
  -e "ARTEX_SECRET_KEY=$SECRET_KEY" \
  ghcr.io/baarai/artex@sha256:570d94608c3bfd96a48dedf48f54fdad520f67e8b2264983494eb618d98c8afc

echo "ARTEX updated and running."
echo "Secret key saved to: $SECRET_KEY_FILE"
