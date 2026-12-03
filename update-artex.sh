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
IMAGE="ghcr.io/baarai/artex:latest"

# --- Discover the current ARTEX + postgres containers -------------------------
ARTEX_NAME=""
POSTGRES_NAME=""
for c in $(docker ps -aq --filter "label=${LABEL}"); do
    img=$(docker inspect "$c" --format '{{.Config.Image}}')
    name=$(docker inspect "$c" --format '{{.Name}}' | sed 's#^/##')
    case "$img" in
        *baarai/artex*) ARTEX_NAME="$name" ;;
        *postgres*)     POSTGRES_NAME="$name" ;;
    esac
done

if [ -z "$ARTEX_NAME" ]; then
    echo "ERROR: no CSAI-managed ARTEX container found."
    echo "Install/start ARTEX once via CSAI Plugin Hub first, then re-run this script."
    exit 1
fi
echo "Found ARTEX container: $ARTEX_NAME"
[ -n "$POSTGRES_NAME" ] && echo "Found postgres container: $POSTGRES_NAME"

# --- Capture config of BOTH containers BEFORE touching anything ---------------
OLD_IMAGE=$(docker inspect "$ARTEX_NAME" --format '{{.Image}}')
HOST_PORT=$(docker inspect "$ARTEX_NAME" --format '{{range $p, $b := .HostConfig.PortBindings}}{{(index $b 0).HostPort}}{{end}}')
MEM_MB=$(( $(docker inspect "$ARTEX_NAME" --format '{{.HostConfig.Memory}}') / 1024 / 1024 ))
PIDS=$(docker inspect "$ARTEX_NAME" --format '{{.HostConfig.PidsLimit}}')

# Full env of the existing ARTEX container (gateway URL/token, PG DSN, etc.)
ENV_ARGS=()
while IFS= read -r line; do
    [ -n "$line" ] && ENV_ARGS+=(-e "$line")
done < <(docker inspect "$ARTEX_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}')

# ARTEX mounts (type|source-or-name|target|rw), preserved exactly
MOUNT_ARGS=()
while IFS='|' read -r mtype msrc mdst mrw; do
    [ -z "$mtype" ] && continue
    opts="type=$mtype,source=$msrc,target=$mdst"
    [ "$mrw" != "true" ] && opts="$opts,ro"
    MOUNT_ARGS+=(--mount "$opts")
done < <(docker inspect "$ARTEX_NAME" --format '{{range .Mounts}}{{.Type}}|{{if .Source}}{{.Source}}{{else}}{{.Name}}{{end}}|{{.Destination}}|{{.RW}}{{"\n"}}{{end}}')

# ARTEX networks + aliases, one line per network: "netname|alias1,alias2,..."
NETWORK_LINES=$(docker inspect "$ARTEX_NAME" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}|{{range $i, $a := $v.Aliases}}{{if $i}},{{end}}{{$a}}{{end}}{{"\n"}}{{end}}')

# CSAI labels (install + version IDs)
LABEL_ARGS=()
while IFS= read -r l; do
    [ -n "$l" ] && LABEL_ARGS+=(--label "$l")
done < <(docker inspect "$ARTEX_NAME" --format '{{range $k, $v := .Config.Labels}}{{printf "%s=%s" $k $v}}{{"\n"}}{{end}}' | grep '^io.csai.plugin')

# Postgres config (captured before removal)
PG_IMAGE=""; PG_MEM_MB=512; PG_PIDS=128; PG_NET=""; PG_ALIAS="postgres"
PG_MOUNT_ARGS=(); PG_ENV_ARGS=()
if [ -n "$POSTGRES_NAME" ]; then
    PG_IMAGE=$(docker inspect "$POSTGRES_NAME" --format '{{.Config.Image}}')
    PG_MEM_MB=$(( $(docker inspect "$POSTGRES_NAME" --format '{{.HostConfig.Memory}}') / 1024 / 1024 ))
    PG_PIDS=$(docker inspect "$POSTGRES_NAME" --format '{{.HostConfig.PidsLimit}}')
    PG_NET=$(docker inspect "$POSTGRES_NAME" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}{{end}}')
    PG_ALIAS=$(docker inspect "$POSTGRES_NAME" --format '{{range $k, $v := .NetworkSettings.Networks}}{{range $v.Aliases}}{{if eq . "postgres"}}{{.}}{{end}}{{end}}{{end}}')
    [ -n "$PG_ALIAS" ] || PG_ALIAS="postgres"
    while IFS='|' read -r mtype msrc mdst mrw; do
        [ -z "$mtype" ] && continue
        PG_MOUNT_ARGS+=(--mount "type=$mtype,source=$msrc,target=$mdst")
    done < <(docker inspect "$POSTGRES_NAME" --format '{{range .Mounts}}{{.Type}}|{{if .Source}}{{.Source}}{{else}}{{.Name}}{{end}}|{{.Destination}}|{{.RW}}{{"\n"}}{{end}}')
    while IFS= read -r line; do
        case "$line" in POSTGRES_*) PG_ENV_ARGS+=(-e "$line") ;; esac
    done < <(docker inspect "$POSTGRES_NAME" --format '{{range .Config.Env}}{{println .}}{{end}}')
fi

# --- Pull new image -----------------------------------------------------------
docker pull "$IMAGE"
NEW_IMAGE_ID=$(docker image inspect "$IMAGE" --format '{{.Id}}')
if docker image inspect "$OLD_IMAGE" >/dev/null 2>&1; then
    RUN_IMAGE="$OLD_IMAGE"   # keep the exact digest CSAI approved if still present
else
    RUN_IMAGE="$IMAGE"
    echo "NOTE: previously approved digest unavailable; running :latest"
fi

# --- Recreate containers -------------------------------------------------------
echo "Recreating containers..."
docker stop "$ARTEX_NAME" 2>/dev/null || true
docker rm "$ARTEX_NAME" 2>/dev/null || true
if [ -n "$POSTGRES_NAME" ]; then
    docker stop "$POSTGRES_NAME" 2>/dev/null || true
    docker rm "$POSTGRES_NAME" 2>/dev/null || true
fi

if [ -n "$POSTGRES_NAME" ]; then
    docker run -d --name "$POSTGRES_NAME" \
        --memory="${PG_MEM_MB}m" --pids-limit="$PG_PIDS" \
        --network "$PG_NET" --network-alias "$PG_ALIAS" \
        "${PG_MOUNT_ARGS[@]}" "${LABEL_ARGS[@]}" "${PG_ENV_ARGS[@]}" \
        "$PG_IMAGE"
    echo "Waiting for postgres to accept connections..."
    for i in $(seq 1 30); do
        if docker exec "$POSTGRES_NAME" pg_isready -U artex -d artex >/dev/null 2>&1; then
            break
        fi
        sleep 1
    done
fi

# Primary network + aliases from the capture; extra networks attached after.
FIRST_LINE=$(echo "$NETWORK_LINES" | head -1)
PRIMARY_NET="${FIRST_LINE%%|*}"
PRIMARY_ALIASES="${FIRST_LINE#*|}"

docker run -d --name "$ARTEX_NAME" \
    --memory="${MEM_MB}m" --pids-limit="$PIDS" \
    --publish "127.0.0.1:${HOST_PORT}:8787" \
    --network "$PRIMARY_NET" \
    ${PRIMARY_ALIASES:+--network-alias "$PRIMARY_ALIASES"} \
    "${MOUNT_ARGS[@]}" "${LABEL_ARGS[@]}" "${ENV_ARGS[@]}" \
    "$RUN_IMAGE"

# Attach remaining networks (with their aliases)
echo "$NETWORK_LINES" | tail -n +2 | while IFS='|' read -r net aliases; do
    [ -z "$net" ] && continue
    if [ -n "$aliases" ] && [ "$aliases" != "$PRIMARY_ALIASES" ]; then
        docker network connect --alias "$aliases" "$net" "$ARTEX_NAME" 2>/dev/null || docker network connect "$net" "$ARTEX_NAME" || true
    else
        docker network connect "$net" "$ARTEX_NAME" 2>/dev/null || true
    fi
done

# --- Cleanup superseded image ---------------------------------------------------
if [ "$OLD_IMAGE" != "$NEW_IMAGE_ID" ] && [ "$RUN_IMAGE" != "$OLD_IMAGE" ]; then
    IN_USE=$(docker ps -aq --filter "ancestor=${OLD_IMAGE}" | wc -l)
    if [ "$IN_USE" -eq 0 ]; then
        docker rmi "$OLD_IMAGE" 2>/dev/null || true
    fi
fi
docker image prune -f >/dev/null

# Report the actual assigned port (CSAI uses dynamic host ports; its reconciler
# may also recreate the container once more after this script finishes).
sleep 3
ACTUAL_PORT=$(docker port "$ARTEX_NAME" 8787 2>/dev/null | awk -F: '/127.0.0.1/{print $NF}' | head -1)
echo "ARTEX updated and running on http://127.0.0.1:${ACTUAL_PORT:-?}"
echo "Note: CSAI's reconciler may recreate the container once more; check the"
echo "plugin card for the final endpoint (Open App follows CSAI's records)."
