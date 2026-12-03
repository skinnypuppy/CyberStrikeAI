#!/bin/bash
set -e

# Update/recreate the CSAI-managed ARTEX plugin containers.
#
# Fully dynamic: discovers the current install's containers via CSAI labels,
# captures their env (including the per-start LLM gateway URL + token), networks,
# and mounts, then recreates them against a freshly pulled ghcr.io/baarai/artex:latest.
# No install IDs, ports, or volume names are hardcoded, so the script survives
# reinstalls and CSAI restarts.
#
# Persistence: all volumes/mounts are preserved, so the ARTEX database, app data,
# and JWT secret key (ARTEX_JWT_KEY_DIR=/app/keys) survive every recreation.

LABEL="io.csai.plugin.install"

# --- Discover the current ARTEX + postgres containers -------------------------
find_artex() {
    for c in $(docker ps -aq --filter "label=${LABEL}"); do
        img=$(docker inspect "$c" --format '{{.Config.Image}}')
        case "$img" in *baarai/artex*) echo "$c"; return 0;; esac
    done
    return 1
}
find_postgres() {
    for c in $(docker ps -aq --filter "label=${LABEL}"); do
        img=$(docker inspect "$c" --format '{{.Config.Image}}')
        case "$img" in *postgres*) echo "$c"; return 0;; esac
    done
    return 1
}

ARTEX_CID=$(find_artex || true)
if [ -z "$ARTEX_CID" ]; then
    echo "ERROR: no CSAI-managed ARTEX container found."
    echo "Install/start ARTEX once via CSAI Plugin Hub first, then re-run this script."
    exit 1
fi
ARTEX_NAME=$(docker inspect "$ARTEX_CID" --format '{{.Name}}' | sed 's#^/##')
POSTGRES_CID=$(find_postgres || true)
POSTGRES_NAME=$( [ -n "$POSTGRES_CID" ] && docker inspect "$POSTGRES_CID" --format '{{.Name}}' | sed 's#^/##' || echo "" )

echo "Found ARTEX container: $ARTEX_NAME"

# --- Capture current config ---------------------------------------------------
OLD_IMAGE=$(docker inspect "$ARTEX_CID" --format '{{.Image}}')
HOST_PORT=$(docker inspect "$ARTEX_CID" --format '{{range $p, $b := .HostConfig.PortBindings}}{{(index $b 0).HostPort}}{{end}}')

# Full env from the existing ARTEX container (gateway URL/token, PG DSN, etc.)
ENV_ARGS=()
while IFS= read -r line; do
    [ -n "$line" ] && ENV_ARGS+=("-e" "$line")
done < <(docker inspect "$ARTEX_CID" --format '{{range .Config.Env}}{{println .}}{{end}}')

# Mounts (volumes + bind targets) preserved exactly
MOUNT_ARGS=()
while IFS= read -r m; do
    [ -z "$m" ] && continue
    type=$(echo "$m" | jq -r '.Type'); src=$(echo "$m" | jq -r '.Source // .Name'); dst=$(echo "$m" | jq -r '.Destination'); rw=$(echo "$m" | jq -r '.RW')
    opts="type=$type,source=$src,target=$dst"
    [ "$rw" != "true" ] && opts="$opts,ro"
    MOUNT_ARGS+=("--mount" "$opts")
done < <(docker inspect "$ARTEX_CID" --format '{{range .Mounts}}{{. | json}}{{"\n"}}{{end}}')

# Networks + aliases
NET_ARGS=()
FIRST_NET=1
while IFS= read -r n; do
    [ -z "$n" ] && continue
    net=$(echo "$n" | jq -r '.name')
    aliases=$(echo "$n" | jq -r '.aliases // [] | .[]' | grep -v "^${ARTEX_NAME}$" | paste -sd,)
    args=(--network "$net")
    [ -n "$aliases" ] && args+=(--network-alias "$aliases")
    if [ $FIRST_NET -eq 1 ]; then
        NET_ARGS+=("${args[@]}")
        FIRST_NET=0
    else
        EXTRA_NETS+=("${args[@]}")
    fi
done < <(docker inspect "$ARTEX_CID" --format '{{range $k, $v := .NetworkSettings.Networks}}{{{"name": $k, "aliases": $v.Aliases} | json}}{{"\n"}}{{end}}')

# Labels (install + version IDs)
LABEL_ARGS=()
while IFS= read -r l; do
    [ -n "$l" ] && LABEL_ARGS+=("--label" "$l")
done < <(docker inspect "$ARTEX_CID" --format '{{range $k, $v := .Config.Labels}}{{printf "%s=%s" $k $v}}{{"\n"}}{{end}}' | grep "^io.csai.plugin")

# Resource limits from the existing container
MEM=$(docker inspect "$ARTEX_CID" --format '{{.HostConfig.Memory}}')
PIDS=$(docker inspect "$ARTEX_CID" --format '{{.HostConfig.PidsLimit}}')
MEM_MB=$(( MEM / 1024 / 1024 ))

# Postgres resource limits
PG_MEM_MB=512; PG_PIDS=128
if [ -n "$POSTGRES_CID" ]; then
    PG_MEM_MB=$(( $(docker inspect "$POSTGRES_CID" --format '{{.HostConfig.Memory}}') / 1024 / 1024 ))
    PG_PIDS=$(docker inspect "$POSTGRES_CID" --format '{{.HostConfig.PidsLimit}}')
fi

# --- Pull new image -----------------------------------------------------------
docker pull ghcr.io/baarai/artex:latest
NEW_IMAGE_ID=$(docker image inspect ghcr.io/baarai/artex:latest --format '{{.Id}}')
if docker image inspect "$OLD_IMAGE" >/dev/null 2>&1; then
    RUN_IMAGE="$OLD_IMAGE"   # keep the exact digest CSAI approved if still present
else
    RUN_IMAGE="ghcr.io/baarai/artex:latest"
    echo "NOTE: previously approved digest unavailable; running :latest"
fi

# --- Recreate containers -------------------------------------------------------
docker stop "$ARTEX_NAME" 2>/dev/null || true
docker rm "$ARTEX_NAME" 2>/dev/null || true
if [ -n "$POSTGRES_NAME" ]; then
    docker stop "$POSTGRES_NAME" 2>/dev/null || true
    docker rm "$POSTGRES_NAME" 2>/dev/null || true
fi

if [ -n "$POSTGRES_NAME" ]; then
    PG_IMAGE=$(docker inspect "$POSTGRES_CID" --format '{{.Config.Image}}')
    PG_MOUNTS=()
    while IFS= read -r m; do
        [ -z "$m" ] && continue
        type=$(echo "$m" | jq -r '.Type'); src=$(echo "$m" | jq -r '.Source // .Name'); dst=$(echo "$m" | jq -r '.Destination')
        PG_MOUNTS+=("--mount" "type=$type,source=$src,target=$dst")
    done < <(docker inspect "$POSTGRES_CID" --format '{{range .Mounts}}{{. | json}}{{"\n"}}{{end}}')
    PG_ENV=()
    while IFS= read -r line; do
        case "$line" in POSTGRES_*) PG_ENV+=("-e" "$line");; esac
    done < <(docker inspect "$POSTGRES_CID" --format '{{range .Config.Env}}{{println .}}{{end}}')
    PG_NET=$(docker inspect "$POSTGRES_CID" --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}')
    PG_ALIAS=$(docker inspect "$POSTGRES_CID" --format '{{range $k, $v := .NetworkSettings.Networks}}{{range $v.Aliases}}{{if eq . "postgres"}}{{.}}{{end}}{{end}}{{end}}')
    docker run -d --name "$POSTGRES_NAME" \
        --memory="${PG_MEM_MB}m" --pids-limit="$PG_PIDS" \
        --network "$PG_NET" --network-alias "${PG_ALIAS:-postgres}" \
        "${PG_MOUNTS[@]}" "${LABEL_ARGS[@]}" "${PG_ENV[@]}" "$PG_IMAGE"
    sleep 5
fi

docker run -d --name "$ARTEX_NAME" \
    --memory="${MEM_MB}m" --pids-limit="$PIDS" \
    --publish "127.0.0.1:${HOST_PORT}:8787" \
    "${NET_ARGS[@]}" "${MOUNT_ARGS[@]}" "${LABEL_ARGS[@]}" "${ENV_ARGS[@]}" \
    "$RUN_IMAGE"

# Attach to any additional networks
if [ -n "${EXTRA_NETS:-}" ]; then
    i=0
    while [ $i -lt ${#EXTRA_NETS[@]} ]; do
        net="${EXTRA_NETS[$i]}"; alias_arg="${EXTRA_NETS[$((i+1))]}"
        docker network connect "$net" "$ARTEX_NAME" ${alias_arg:+${alias_arg#--network-alias }} 2>/dev/null || true
        i=$((i+2))
    done
fi

# --- Cleanup superseded image ---------------------------------------------------
if [ "$OLD_IMAGE" != "$NEW_IMAGE_ID" ] && [ "$RUN_IMAGE" != "$OLD_IMAGE" ]; then
    IN_USE=$(docker ps -aq --filter "ancestor=${OLD_IMAGE}" | wc -l)
    [ "$IN_USE" -eq 0 ] && docker rmi "$OLD_IMAGE" 2>/dev/null || true
fi
docker image prune -f >/dev/null

echo "ARTEX updated and running on http://127.0.0.1:${HOST_PORT}"
