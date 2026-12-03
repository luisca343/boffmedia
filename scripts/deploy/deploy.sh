#!/usr/bin/env bash
#
# Recreate a Boffmedia container from an immutable image tag, and roll back if
# the new one does not come up healthy.
#
# Install on the production host as /opt/scripts/deploy.sh (chmod +x). The
# deploy workflows call it over SSH with the run number as the tag:
#
#     /opt/scripts/deploy.sh api 412
#
# WHY THIS EXISTS RATHER THAN A COMMAND IN THE WORKFLOW
#   The run flags — volumes, env file, ports — are host facts, not repo facts,
#   so they belong here where they can be right. The previous deploy step ran
#   `docker pull … && docker restart <name>`, which cannot work: restart
#   restarts the EXISTING container from its existing image, so a freshly
#   pulled image is never picked up. The container has to be recreated.
#
# WHY IT WAITS FOR HEALTHY
#   Both images declare a HEALTHCHECK. A container whose process died or bound
#   the wrong port still reports "Up", so "docker run succeeded" proves nothing
#   — waiting for the health status is what actually proves the deploy worked.
#
set -euo pipefail

SERVICE="${1:?usage: deploy.sh <api|web|discord> <tag>}"
TAG="${2:?usage: deploy.sh <api|web|discord> <tag>}"

case "$SERVICE" in
  api)
    NAME="boffmedia-server"
    IMAGE="luisca343/boffmedia-server2"
    # Reuse the host's actual asset mount. --mount requires the source to exist.
    current_public="$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/public"}}{{.Source}}{{end}}{{end}}' "$NAME" 2>/dev/null || true)"
    api_public="${API_PUBLIC_DIR:-${current_public:-/mnt/public}}"
    api_env=/etc/boffmedia/api.env
    socket_port=""
    if [[ -r "$api_env" ]]; then
      socket_port="$(sed -n 's/^SOCKET_PORT=//p' "$api_env" | tail -n 1)"
    fi
    socket_port="${socket_port:-34304}"
    RUN_FLAGS=(
      -p 34301:34301
      -p "${API_SOCKET_HOST_PORT:-$socket_port}:$socket_port"
      --env-file "$api_env"
      --mount "type=bind,src=$api_public,dst=/app/public,readonly"
      -v /srv/boffmedia/uploads:/app/var/uploads
      --mount type=bind,src=/mnt/laboon,dst=/app/laboon
      -v /etc/boffmedia/boffmedia-b6e4f721c326.json:/app/boffmedia-b6e4f721c326.json:ro
      --restart unless-stopped
    )
    ;;
  web)
    NAME="boffmedia-web"
    IMAGE="luisca343/boffmedia-web2"
    RUN_FLAGS=(
      -p 34333:3000
      --mount type=bind,src=/mnt/public,dst=/app/apps/web/public,readonly
      --mount type=bind,src=/mnt/public,dst=/app/public,readonly
      --mount type=bind,src=/docker/config/boffmedia/web.env,dst=/app/.env.local,readonly
      --mount type=bind,src=/docker/config/boffmedia/web.env,dst=/app/apps/web/.env.local,readonly
      --restart unless-stopped
    )
    ;;
  # A1. The Discord bot, from the SAME IMAGE as the API with a different
  # entrypoint. Not a second build: the image already carries ffmpeg for
  # @discordjs/voice, and `nest build` emits dist/discord-main.js beside
  # dist/main.js because both live under src/.
  #
  # Deploy ORDER matters, once. The api container must be redeployed with
  # DISCORD_BOT_ENABLED=false in /etc/boffmedia/api.env BEFORE this one starts,
  # or two gateway clients answer the same slash command with the same token —
  # Discord does not refuse that, it just delivers each interaction to one of
  # them, so the symptom is commands that intermittently work.
  #
  # No -p: the bot has no HTTP surface. It is an application CONTEXT, not a
  # server, so there is nothing to bind and nothing to health-check — the
  # image's HEALTHCHECK curls localhost:34301, which this process does not
  # serve, so it is disabled here and wait_for_health falls back to "is it
  # still running" (the `none` branch below).
  discord)
    NAME="boffmedia-discord"
    IMAGE="luisca343/boffmedia-server2"
    api_bot_enabled="$(docker exec boffmedia-server node -p 'process.env.DISCORD_BOT_ENABLED ?? ""')"
    if [[ "$api_bot_enabled" != false ]]; then
      echo "[deploy] Discord stays with the API until DISCORD_BOT_ENABLED=false on that container"
      exit 0
    fi
    RUN_FLAGS=(
      --entrypoint node
      --no-healthcheck
      --env-file /etc/boffmedia/api.env
      # Same env file as the API on purpose: the bot imports @/config/env, which
      # validates the WHOLE schema at import time (A12), so it needs the DB and
      # JWT names even though it only uses some of them. Splitting the file
      # would mean two places to add a variable and one of them forgotten.
      -e DISCORD_BOT_ENABLED=true
      --restart unless-stopped
    )
    RUN_ARGS=(dist/discord-main.js)
    ;;
  *)
    echo "unknown service '$SERVICE' (expected api, web or discord)" >&2
    exit 2
    ;;
esac

# Only the discord branch passes a command; the others use the image's CMD.
#
# Written as an `if`, not `[ ... ] && RUN_ARGS=()`. Under `set -e` that compound
# EXITS when the test is false -- which is exactly the discord case, the one
# branch that sets it -- so the deploy would abort before starting anything,
# with no output. `${RUN_ARGS+x}` also has to be the test rather than
# `${RUN_ARGS[0]}`, because `set -u` makes reading an element of an unset array
# an error in bash 4.
if [ -z "${RUN_ARGS+x}" ]; then
  RUN_ARGS=()
fi
# ─────────────────────────────────────────────────────────────────────────────

HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-240}"

# The tag currently serving, so a failed deploy has somewhere to go back to.
PREVIOUS_IMAGE="$(docker inspect --format '{{.Config.Image}}' "$NAME" 2>/dev/null || true)"

start_container() {
  local image="$1"
  # `"${RUN_ARGS[@]+...}"` rather than a bare `"${RUN_ARGS[@]}"`: expanding an
  # EMPTY array is an unbound-variable error under `set -u` in bash 4, which is
  # what api and web would hit on every deploy. bash 5 permits it; the server's
  # version is not something this script should depend on.
  docker run -d --name "$NAME" "${RUN_FLAGS[@]}" "$image"     "${RUN_ARGS[@]+"${RUN_ARGS[@]}"}" >/dev/null
}

# The API's liveness check stays healthy through a degraded MySQL connection.
# Deployment additionally requires a ready database and working release listing.
api_ready() {
  docker exec "$NAME" node -e '
    async function read(path) {
      const response = await fetch("http://127.0.0.1:34301" + path, {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }
    Promise.all([read("/health"), read("/desktop/downloads")])
      .then(([health, downloads]) => {
        if (health.status !== "ok" || downloads.success !== true ||
            !Array.isArray(downloads.data)) process.exitCode = 1;
      })
      .catch(() => { process.exitCode = 1; });
  '
}

wait_for_health() {
  local check_readiness="${1:-false}"
  local deadline=$(( SECONDS + HEALTH_TIMEOUT ))
  while (( SECONDS < deadline )); do
    local status
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$NAME" 2>/dev/null || echo missing)"
    case "$status" in
      healthy)
        if [[ "$check_readiness" != true || "$SERVICE" != api ]] || api_ready; then
          return 0
        fi
        sleep 5
        ;;
      unhealthy) return 1 ;;
      missing)   return 1 ;;
      none)
        local running
        running="$(docker inspect --format '{{.State.Running}} {{.RestartCount}}' "$NAME" 2>/dev/null)" || return 1
        [[ "$running" == "true "* ]] || return 1
        sleep 5
        [[ "$(docker inspect --format '{{.State.Running}} {{.RestartCount}}' "$NAME" 2>/dev/null)" == "$running" ]]
        return $?
        ;;
      *) sleep 5 ;;
    esac
  done
  return 1
}

echo "[deploy] $SERVICE -> $IMAGE:$TAG  (current: ${PREVIOUS_IMAGE:-none})"
docker pull "$IMAGE:$TAG"

# Keep the previous container and its exact configuration until the new one is ready.
previous_container=""
if [[ -n "$PREVIOUS_IMAGE" ]]; then
  previous_container="$NAME-rollback-$$"
  docker stop "$NAME" >/dev/null
  if ! docker rename "$NAME" "$previous_container"; then
    docker start "$NAME" >/dev/null
    exit 1
  fi
fi

if start_container "$IMAGE:$TAG" && wait_for_health true; then
  if [[ -n "$previous_container" ]]; then
    docker rm "$previous_container" >/dev/null || echo "[deploy] could not remove $previous_container" >&2
  fi
  echo "[deploy] $NAME is healthy on $IMAGE:$TAG"
  exit 0
fi

echo "[deploy] $NAME failed to start or become ready within ${HEALTH_TIMEOUT}s" >&2
docker logs --tail 50 "$NAME" >&2 || true

if [[ -z "$previous_container" ]]; then
  echo "[deploy] no previous image recorded — leaving the failed container up for inspection" >&2
  exit 1
fi

echo "[deploy] rolling back to $PREVIOUS_IMAGE" >&2
docker rm -f "$NAME" >/dev/null 2>&1 || true
if docker rename "$previous_container" "$NAME" &&
   docker start "$NAME" >/dev/null &&
   wait_for_health; then
  echo "[deploy] rolled back to $PREVIOUS_IMAGE" >&2
else
  echo "[deploy] ROLLBACK ALSO UNHEALTHY — $NAME needs manual attention" >&2
fi
exit 1
