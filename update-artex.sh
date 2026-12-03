#!/bin/bash
set -e

# Update/recreate the current ARTEX plugin install (managed by CSAI Plugin Hub).
# Matches the containers CSAI creates for install f262de43-0911-4f57-8b8a-c52bbc4a633a.
# Persistence: pgdata and /app/keys are bind-mounted from the plugin data dir, so
# recreating containers does NOT lose the database or the ARTEX secret key.

INSTALL_ID="f262de43-0911-4f57-8b8a-c52bbc4a633a"
VERSION_ID="856f6dc5-30b4-45e4-bd1f-877707246186"
PROJECT="csai-p-4edd2a1f6d47f4b59c8701cb"
PLUGIN_DIR="/home/hacker/tools/ai/CyberStrikeAI/data/plugins/${INSTALL_ID}"
ARTEX_NAME="${PROJECT}-f025eaf99d"
POSTGRES_NAME="${PROJECT}-a942b37ccf"
NETWORK_PRIVATE="${PROJECT}"
NETWORK_WEB="${PROJECT}-web"
DATA_DIR="${PLUGIN_DIR}/data/artex/app-data"
PGDATA_DIR="${PLUGIN_DIR}/data/postgres/pgdata"
KEYS_VOLUME="79a7667cb693a1840e033345d533b37f7f07c64cfbb7a664e944119febd5a1d3"
DB_PASSWORD_FILE="${PLUGIN_DIR}/secrets/db-password"
HOST_PORT="32772"

IMAGE="ghcr.io/baarai/artex:latest"
IMAGE_SHA="ghcr.io/baarai/artex@sha256:570d94608c3bfd96a48dedf48f54fdad520f67e8b2264983494eb618d98c8afc"

DB_PASSWORD=$(cat "$DB_PASSWORD_FILE")

# Pull latest image
docker pull "$IMAGE"

# Stop and remove old containers
docker stop "$ARTEX_NAME" 2>/dev/null || true
docker rm "$ARTEX_NAME" 2>/dev/null || true
docker stop "$POSTGRES_NAME" 2>/dev/null || true
docker rm "$POSTGRES_NAME" 2>/dev/null || true

# Ensure networks exist (created by CSAI on install)
docker network inspect "$NETWORK_PRIVATE" >/dev/null 2>&1 || \
  docker network create --driver bridge --label "io.csai.plugin.install=${INSTALL_ID}" --label "io.csai.plugin.version=${VERSION_ID}" "$NETWORK_PRIVATE"
docker network inspect "$NETWORK_WEB" >/dev/null 2>&1 || \
  docker network create --driver bridge --label "io.csai.plugin.install=${INSTALL_ID}" --label "io.csai.plugin.version=${VERSION_ID}" "$NETWORK_WEB"

# Start postgres (pgdata persisted on host bind mount)
docker run -d \
  --name "$POSTGRES_NAME" \
  --memory=512m \
  --pids-limit=128 \
  --network "$NETWORK_PRIVATE" \
  --network-alias postgres \
  --volume "${PGDATA_DIR}:/var/lib/postgresql/data:rw" \
  --label "io.csai.plugin.install=${INSTALL_ID}" \
  --label "io.csai.plugin.version=${VERSION_ID}" \
  -e "POSTGRES_DB=artex" \
  -e "POSTGRES_USER=artex" \
  -e "POSTGRES_PASSWORD=${DB_PASSWORD}" \
  postgres:16-alpine

# Wait for postgres to be ready
sleep 5

# Start ARTEX (data + keys persisted on host; secret key lives in /app/keys)
docker run -d \
  --name "$ARTEX_NAME" \
  --memory=4g \
  --pids-limit=512 \
  --publish "127.0.0.1:${HOST_PORT}:8787" \
  --network "$NETWORK_PRIVATE" \
  --network-alias artex \
  --volume "${DATA_DIR}:/app/data:rw" \
  --volume "${KEYS_VOLUME}:/app/keys:rw" \
  --label "io.csai.plugin.install=${INSTALL_ID}" \
  --label "io.csai.plugin.version=${VERSION_ID}" \
  -e "TZ=Asia/Shanghai" \
  -e "ARTEX_EVENT_BUS=memory" \
  -e "ARTEX_ALLOW_UNISOLATED=1" \
  -e "ARTEX_LLM_PROVIDER=openai" \
  -e "ARTEX_LLM_MODEL=csai-managed" \
  -e "ARTEX_LLM_BASE_URL=http://host.docker.internal:42375/v1" \
  -e "ARTEX_PG_DSN=postgres://artex:${DB_PASSWORD}@postgres:5432/artex?sslmode=disable" \
  "$IMAGE_SHA"

# Attach ARTEX to the web network as well (CSAI proxy path)
docker network connect "$NETWORK_WEB" "$ARTEX_NAME" 2>/dev/null || true

echo "ARTEX updated and running on http://127.0.0.1:${HOST_PORT}"
