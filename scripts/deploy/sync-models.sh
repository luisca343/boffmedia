#!/usr/bin/env bash
#
# sync-models.sh — publish the Pixelmon 3D model tree (models/v2) to the host.
#
# Runs on a workstation and ssh's out (like sync-public.sh). Ordering is the
# whole point of an atomic switch: hashed binaries first, species shards next,
# index.json LAST — a client must never read an index that names a shard (or a
# shard that names a GLB) which is not there yet.
#
#     BOFF_DEPLOY_HOST=you@host scripts/deploy/sync-models.sh
#     BOFF_DEPLOY_HOST=you@host scripts/deploy/sync-models.sh --dry-run --no-build
#     BOFF_DEPLOY_HOST=you@host scripts/deploy/sync-models.sh --prune
#
# Env:
#   BOFF_DEPLOY_HOST   required, user@host for ssh/rsync
#   BOFF_PUBLIC_ROOT   default /mnt/public — the only public root on the host
#
# Options:
#   --dry-run    pass -n to every rsync and print the plan; nothing is sent
#   --no-build   skip `build-pixelmon-models.py`; sync whatever is already at
#                public/smartrotom/models/v2/
#   --prune      ONLY the delete pass: remove remote assets/ and species/ files
#                that the local tree no longer has. Refuses to run with an
#                upload in the same invocation, because clients holding the
#                previous index (max-age=300) still need the old binaries.
#                Run it on the NEXT publish, or at least 10 minutes later.
#
# Uploads never use --delete. v1 (public/smartrotom/models/v1) is never touched.
#
set -euo pipefail

DRY_RUN=0
NO_BUILD=0
PRUNE=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --no-build) NO_BUILD=1 ;;
    --prune) PRUNE=1 ;;
    *)
      echo "[sync-models] unknown argument: $arg" >&2
      echo "usage: sync-models.sh [--dry-run] [--no-build] [--prune]" >&2
      exit 2
      ;;
  esac
done

HOST="${BOFF_DEPLOY_HOST:?BOFF_DEPLOY_HOST is required (user@host) — refusing to run without a target}"
ROOT="${BOFF_PUBLIC_ROOT:-/mnt/public}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

TREE="public/smartrotom/models/v2"
REMOTE="$HOST:$ROOT/smartrotom/models/v2"
INDEX_PATH="$TREE/index.json"

# --mkpath creates the remote smartrotom/models/v2 parents on the very first publish.
RSYNC_FLAGS=(-av --mkpath)
if [ "$DRY_RUN" -eq 1 ]; then
  RSYNC_FLAGS+=(-n)
  echo "[sync-models] --dry-run: no rsync will actually transfer anything"
fi

# --prune is a separate pass: never combined with building or uploading.
if [ "$PRUNE" -eq 1 ]; then
  if [ ! -f "$INDEX_PATH" ]; then
    echo "[sync-models] refusing to prune: $INDEX_PATH not found (the local tree must be the complete, current one)" >&2
    exit 1
  fi
  echo "[sync-models] prune only: deleting remote files absent from $TREE (no upload in this run)"
  rsync "${RSYNC_FLAGS[@]}" --delete --existing --ignore-existing "$TREE/assets/" "$REMOTE/assets/"
  rsync "${RSYNC_FLAGS[@]}" --delete --existing --ignore-existing "$TREE/species/" "$REMOTE/species/"
  echo "[sync-models] prune complete"
  exit 0
fi

if [ "$NO_BUILD" -eq 0 ]; then
  echo "[sync-models] build: python -B scripts/tools/build-pixelmon-models.py"
  python -B scripts/tools/build-pixelmon-models.py
fi

if [ ! -f "$INDEX_PATH" ]; then
  echo "[sync-models] refusing: $INDEX_PATH not found — run without --no-build first" >&2
  exit 1
fi

# Every file the index and shards name must exist locally, or the published
# tree would be internally dangling. A partial --dex build trips this on purpose.
node -e '
  const fs = require("node:fs")
  const path = require("node:path")
  const tree = process.argv[1]
  const index = JSON.parse(fs.readFileSync(path.join(tree, "index.json"), "utf8"))
  const missing = []
  for (const [dex, hash] of Object.entries(index.species || {})) {
    const shardFile = path.join(tree, "species", dex + "." + hash + ".json")
    if (!fs.existsSync(shardFile)) { missing.push(shardFile); continue }
    const shard = JSON.parse(fs.readFileSync(shardFile, "utf8"))
    for (const entry of shard.entries) for (const part of entry.parts) {
      for (const url of [part.glb, part.tex]) {
        if (!url) continue
        const file = path.join(tree, "assets", url.split("/").pop())
        if (!fs.existsSync(file)) missing.push(file)
      }
    }
  }
  if (missing.length) {
    console.error("[sync-models] refusing: " + missing.length + " file(s) named by index/shards are missing locally, e.g. " + missing[0])
    process.exit(1)
  }
  console.log("[sync-models] verified " + Object.keys(index.species).length + " species")
' "$TREE"

echo "[sync-models] host=$HOST root=$ROOT -> $ROOT/smartrotom/models/v2/"

# 1) hashed binaries — immutable, no --delete.
rsync "${RSYNC_FLAGS[@]}" "$TREE/assets/" "$REMOTE/assets/"

# 2) species shards — new hash = new file, no --delete.
rsync "${RSYNC_FLAGS[@]}" "$TREE/species/" "$REMOTE/species/"

# 3) index.json LAST — the atomic switch to the new generation.
rsync "${RSYNC_FLAGS[@]}" "$INDEX_PATH" "$REMOTE/index.json"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "[sync-models] dry run complete — nothing was transferred"
else
  echo "[sync-models] done. Run with --prune on the next publish (or >= 10 min from now) to drop old generations."
fi
