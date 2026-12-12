"use client"

// The dataset's publish stamp, read once per page load. Its own module because
// two independent entry points need it before they build a single url: the
// codex store (`mew-store`) and the cat part loaders (`cat/data-loader`), which
// the builder reaches without going through the store first.

import * as React from "react"
import { mewRead, mewWrite } from "./storage"
import {
  emit,
  getMewDatasetVersion,
  mewUrl,
  setMewDatasetVersion,
  setMewGameVersion,
  subscribe,
  type MewGameVersion,
} from "./mew-store-state"

function readGame(raw: unknown): MewGameVersion | null {
  if (!raw || typeof raw !== "object") return null
  const g = raw as Record<string, unknown>
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
  const game: MewGameVersion = { name: text(g.name), steamBuild: text(g.steamBuild), updatedAt: text(g.updatedAt) }
  return game.name || game.steamBuild || game.updatedAt ? game : null
}

let pending: Promise<void> | null = null
let settled = false

/** Resolves once the publish stamp is known (or known to be unavailable), so
 *  every url built afterwards is version-tagged. Never rejects.
 *
 *  Fetched with `cache: "no-store"` because this one request is what detects
 *  that the cached copy of everything else is stale. */
export function ensureMewDatasetVersion(): Promise<void> {
  if (!pending) {
    pending = (async () => {
      try {
        const r = await fetch(mewUrl("manifest.json"), { cache: "no-store" })
        if (!r.ok) throw new Error("manifest unavailable")
        const m = await r.json()
        if (typeof m?.version === "string") {
          setMewDatasetVersion(m.version)
          mewWrite("dataset-version", m.version)
        }
        // Which game build the data was extracted from. Older manifests carry
        // no `game` block; the header then shows nothing rather than a guess.
        const game = readGame(m?.game)
        setMewGameVersion(game)
        mewWrite("dataset-game", game)
      } catch {
        // Falling back to the LAST KNOWN version rather than to no version at all,
        // and that distinction is what makes the codex work offline in the desktop
        // app. There the stamp is part of the asset cache's key, so an unstamped
        // url is a different key: dropping it would have missed every one of the
        // files this tool had already downloaded, and an offline launch would show
        // an empty codex instead of the one the player was reading yesterday.
        const remembered = await mewRead<string>("dataset-version")
        if (remembered) setMewDatasetVersion(remembered)
        setMewGameVersion(readGame(await mewRead<MewGameVersion>("dataset-game")))
      }
      // Components that build urls while rendering wait for this.
      settled = true
      emit()
    })()
  }
  return pending
}

const stampOrNull = () => (settled ? getMewDatasetVersion() : null)
const unsettled = () => null

/** The publish stamp once it is settled, null before — "" when it settled with
 *  no version at all (offline, nothing remembered). For components that build
 *  asset urls during render and may mount before the manifest has been read
 *  (the builder opened directly): building them while this is null requests
 *  every picture twice, unstamped and then stamped. */
export function useMewDatasetVersion(): string | null {
  React.useEffect(() => {
    void ensureMewDatasetVersion()
  }, [])
  return React.useSyncExternalStore(subscribe, stampOrNull, unsettled)
}
