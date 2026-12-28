#!/usr/bin/env bash
#
# Start the compiled API the way production does and require it to answer.
#
#     check-api-boot.sh <image> [docker run options]
#
# The unit suites build one provider at a time and nothing in them builds
# AppModule, so a feature module that forgets an import type-checks, passes every
# test and dies at boot: "Nest can't resolve dependencies of …". That reached
# production in 0.13.0. This runs the real entrypoints instead.
#
#   deploy-api.yml   check-api-boot.sh <the image just built>
#   validate.yml     check-api-boot.sh node:24-slim -v "$PWD:$PWD" -w "$PWD/apps/api"
#
# The containers sit on an internal Docker network: they reach the MySQL started
# here and nothing else, so no run can touch Discord, Wingull or a real database.
# Every migration is applied first, by the same artifact. The asset volume is a
# stand-in too: the API refuses to start without a Pixelmon jar, so it gets one
# that is valid and empty.
#
set -euo pipefail

IMAGE="${1:?usage: check-api-boot.sh <image> [docker run options]}"
shift
TIMEOUT="${BOOT_TIMEOUT:-180}"
ID="api-boot-check-$$"

cleanup() {
  docker rm -f "$ID-db" "$ID-api" "$ID-bot" >/dev/null 2>&1 || true
  docker network rm "$ID" >/dev/null 2>&1 || true
  docker volume rm "$ID" >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Placeholders, not secrets. NODE_ENV=production is the point: it selects the
# logger and the environment rules the server runs with.
ENVIRONMENT=(
  -e NODE_ENV=production
  -e WEB_URL=https://boot-check.invalid
  -e DESKTOP_UPDATE_BASE_URL=https://boot-check.invalid
  -e DB_HOST=db -e DB_PORT=3306 -e DB_USER=root -e DB_PASSWORD=boot-check
  -e DB_NAME=boffmedia -e WINGULL_DB_NAME=wingull
  -e DATABASE_URL=mysql://root:boot-check@db:3306/boffmedia
  -e JWT_SECRET=boot-check-placeholder-of-32-characters
  -e GOOGLE_CLIENT_ID=boot-check -e GOOGLE_CLIENT_SECRET=boot-check
  -e MC_WORLD=boot-check -e WINGULL_API=http://boot-check.invalid
  -e PUBLIC_ROOT=/boot-check -v "$ID:/boot-check"
)

# start <name> <script> [docker run options]
start() {
  local name="$1" script="$2"
  shift 2
  docker run -d --name "$name" --network "$ID" "${ENVIRONMENT[@]}" "$@" \
    --entrypoint node "$IMAGE" "$script" >/dev/null
}

running() { [[ "$(docker inspect --format '{{.State.Running}}' "$1" 2>/dev/null)" == true ]]; }

# wait_until <name> <command…>: fails as soon as the container is gone.
wait_until() {
  local name="$1" deadline=$((SECONDS + TIMEOUT))
  shift
  while ((SECONDS < deadline)); do
    if "$@"; then return 0; fi
    if ! running "$name"; then
      echo "::error::$name exited ($(docker inspect --format '{{.State.ExitCode}}' "$name")) before it was ready." >&2
      docker logs --tail 60 "$name" >&2 || true
      return 1
    fi
    sleep 3
  done
  echo "::error::$name was not ready within ${TIMEOUT}s." >&2
  docker logs --tail 60 "$name" >&2 || true
  return 1
}

# Over TCP: the image first starts a private server that only has a socket.
db_ready() { docker exec "$ID-db" mysqladmin ping -h 127.0.0.1 -uroot -pboot-check --silent >/dev/null 2>&1; }

# The same two reads deploy.sh asks of a new container.
api_ready() {
  docker exec "$ID-api" node -e '
    const read = async (path) => {
      const res = await fetch("http://127.0.0.1:34301" + path, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    };
    Promise.all([read("/health"), read("/desktop/downloads")])
      .then(([health, downloads]) => {
        if (health.status !== "ok" || downloads.success !== true) process.exitCode = 1;
      })
      .catch(() => { process.exitCode = 1; });
  ' >/dev/null 2>&1
}

# Up, and past its first retry: with Discord unreachable the process has to stay
# alive between attempts. Read into a variable, never `docker logs | grep -q`:
# grep leaves at the first match, docker logs dies on the closed pipe if it still
# had lines to write, and pipefail turns the match into a failure.
bot_ready() {
  local log
  log="$(docker logs "$ID-bot" 2>&1)"
  [[ "$log" == *'Discord bot process up'* && "$log" == *'Discord login failed (attempt 2)'* ]]
}

docker network create --internal "$ID" >/dev/null
docker volume create "$ID" >/dev/null

echo "▸ MySQL"
docker run -d --name "$ID-db" --network "$ID" --network-alias db \
  -e MYSQL_ROOT_PASSWORD=boot-check -e MYSQL_DATABASE=boffmedia mysql:8.0 >/dev/null
wait_until "$ID-db" db_ready
docker exec "$ID-db" mysql -h 127.0.0.1 -uroot -pboot-check -e 'CREATE DATABASE wingull' 2>/dev/null

echo "▸ Migrations and assets"
docker run --rm --network "$ID" "${ENVIRONMENT[@]}" "$@" --entrypoint node "$IMAGE" -e '
  const fs = require("node:fs");
  const AdmZip = require("adm-zip");
  const { drizzle } = require("drizzle-orm/mysql2");
  const { migrate } = require("drizzle-orm/mysql2/migrator");
  const mysql = require("mysql2/promise");
  const file = (path, data) => {
    fs.mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
    fs.writeFileSync(path, data);
  };
  const version = "9.4.3";
  const jar = new AdmZip();
  jar.addFile("META-INF/neoforge.mods.toml", Buffer.from(`[[mods]]\nmodId="pixelmon"\nversion="${version}"\n`));
  for (const folder of ["data/pixelmon/species", "data/pixelmon/moves", "data/pixelmon/spawning", "assets/pixelmon/textures/pokemon"]) {
    jar.addFile(`${folder}/boot-check.txt`, Buffer.from("boot check"));
  }
  file(`/boot-check/smartrotom/packs/Pixelmon-1.21.1-${version}-universal.jar`, jar.toBuffer());
  file("/boot-check/smartrotom/data/biomes/registry/source.json", JSON.stringify({ sha256: "" }));

  (async () => {
    const connection = await mysql.createConnection(process.env.DATABASE_URL);
    await migrate(drizzle(connection), { migrationsFolder: "drizzle/migrations" });
    const [[{ applied }]] = await connection.query("SELECT COUNT(*) AS applied FROM __drizzle_migrations");
    console.log(`  ${applied} migrations applied`);
    await connection.end();
  })().catch((error) => { console.error(error); process.exit(1); });
'

echo "▸ API"
start "$ID-api" dist/main.js "$@" -e DISCORD_BOT_ENABLED=false
wait_until "$ID-api" api_ready
docker logs "$ID-api" 2>&1 | grep -o 'Boot complete in [^"]*' | head -1 | sed 's/^/  /' || true

# The bot is a second entrypoint of the same image, with a module graph of its
# own. Without a network its login fails, and it has to survive that and retry.
echo "▸ Discord bot"
start "$ID-bot" dist/discord-main.js "$@" -e DISCORD_BOT_ENABLED=true -e DISCORD_KEY=boot-check
wait_until "$ID-bot" bot_ready

echo "✔ $IMAGE boots"
