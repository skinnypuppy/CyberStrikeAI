#!/bin/bash
set -e

# Update/recreate the current ARTEX plugin install (managed by CSAI Plugin Hub).
# Matches the containers CSAI creates for install f262de43-0911-4f57-8b8a-c52bbc4a633a.
#
# Persistence:
#   - pgdata and /app/keys are bind-mounted from the plugin data dir, so recreating
#     containers does NOT lose the database or the ARTEX secret key (login survives).
#   - The CSAI LLM gateway port is dynamically allocated per CSAI start, so the
#     gateway URL + API key are captured from the existing container before recreation.
#     (A CSAI-driven plugin start/reconcile supersedes these with fresh credentials.)
#
# Cleanup:
#   - After recreation, the previously running image digest is removed (it becomes
#     dangling after pulling a newer :latest), plus a dangling-image prune.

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

DB_PASSWORD=$(cat "$DB_PASSWORD_FILE")

# Capture current config from the existing ARTEX container (before removal):
# old image digest (for cleanup) and LLM gateway env (URL/port + API key).
if docker inspect "$ARTEX_NAME" >/dev/null 2>&1; then
    OLD_IMAGE=$(docker inspect "$ARTEX_NAME" --format '{{.Image}}')
    LLM_BASE_URL=$(docker inspect "$ARTEX_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^ARTEX_LLM_BASE_URL=' | cut -d= -f2-)
    LLM_PROVIDER=$(docker inspect "$ARTEX_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^ARTEX_LLM_PROVIDER=' | cut -d= -f2-)
    LLM_MODEL=$(docker inspect "$ARTEX_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^ARTEX_LLM_MODEL=' | cut -d= -f2-)
    OPENAI_API_KEY=$(docker inspect "$ARTEX_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep '^OPENAI_API_KEY=' | cut -d= -f2-)
else
    echo "WARNING: no existing ${ARTEX_NAME} container; cannot capture LLM gateway config."
    echo "Start the plugin once via CSAI Plugin Hub first, then re-run this script."
    exit 1
fi

# Resolve the image reference to run: prefer the digest CSAI locked (if it still
# exists locally after pulling latest); otherwise use the freshly pulled :latest.
docker pull "$IMAGE"
NEW_IMAGE_ID=$(docker image inspect "$IMAGE" --format '{{.Id}}')
if docker image inspect "$OLD_IMAGE" >/dev/null 2>&1; then
    RUN_IMAGE="$OLD_IMAGE"   # keep the exact digest CSAI approved
else
    RUN_IMAGE="$IMAGE"      # digest gone upstream; fall back to latest
    echo "NOTE: previously approved digest no longer available; running ${IMAGE}"
fi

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
  -e "ARTEX_LLM_PROVIDER=${LLM_PROVIDER}" \
  -e "ARTEX_LLM_MODEL=${LLM_MODEL}" \
  -e "ARTEX_LLM_BASE_URL=${LLM_BASE_URL}" \
  -e "OPENAI_API_KEY=${OPENAI_API_KEY}" \
  -e "ARTEX_PG_DSN=postgres://artex:${DB_PASSWORD}@postgres:5432/artex?sslmode=disable" \
  "$RUN_IMAGE"

# Attach ARTEX to the web network as well (CSAI proxy path)
docker network connect "$NETWORK_WEB" "$ARTEX_NAME" 2>/dev/null || true

# Cleanup: remove the superseded image digest if it differs from what is now
# running and nothing else uses it, plus dangling layers from the pull.
if [ -n "$OLD_IMAGE" ] && [ "$OLD_IMAGE" != "$NEW_IMAGE_ID" ] && [ "$RUN_IMAGE" != "$OLD_IMAGE" ]; then
    IN_USE=$(docker ps -aq --filter "ancestor=${OLD_IMAGE}" | wc -l)
    if [ "$IN_USE" -eq 0 ]; then
        docker rmi "$OLD_IMAGE" 2>/dev/null || true
    fi
fi
docker image prune -f >/dev/null

echo "ARTEX updated and running on http://127.0.0.1:${HOST_PORT}"
echo "LLM gateway: ${LLM_BASE_URL}"
