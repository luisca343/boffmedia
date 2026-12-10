"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useLiveReading } from "../../_hooks/LiveReading"
import { useCatalogue } from "../../_hooks/useCatalogue"
import { favoriteKey, useFavoriteKeys } from "../../_hooks/useFavorites"
import { boardOrder, filterCounts, filterSpawns, keepSelection, newKeys as diffKeys, ordinalOf, parseSel, parseVer, resolveSel, selParam, verParam, type InicioFilter, type VoiceRef } from "../../_utils/inicio"
import { spawnKey, spawnLabel } from "../../_utils/spawnRarity"
import type { PossibleSpawn } from "../PossibleSpawns"
import { InicioBelow } from "./InicioBelow"
import { InicioBoard, usePlayerState } from "./InicioBoard"
import { InicioPanel } from "./InicioPanel"
import type { TileStatus } from "./InicioTile"

/** Writes the filter and the chosen signal into the address without adding a history entry. */
function syncUrl(patch: { ver?: string | null; sel?: string | null }) {
  const url = new URL(window.location.href)
  if ("ver" in patch) {
    if (patch.ver) url.searchParams.set("ver", patch.ver)
    else url.searchParams.delete("ver")
    url.searchParams.delete("fav")
  }
  if ("sel" in patch) {
    if (patch.sel) url.searchParams.set("sel", patch.sel)
    else url.searchParams.delete("sel")
  }
  const next = `${url.pathname}${url.search}${url.hash}`
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, "", next)
}

/**
 * Inicio: the signals near the player and the one chosen, side by side and exactly as tall as the
 * screen, then (one scroll down) where the player stands and the reference. It sits inside
 * AppWrapper's <main>. It owns what board and panel share: the filter, the chosen signal and the one
 * being previewed.
 */
export function InicioScreen() {
  const t = useTranslations("pokedex")
  useCatalogue()
  const params = useSearchParams()
  const reading = useLiveReading()
  const player = usePlayerState()
  const { pokedexData, getPokemonStatus, refetch } = usePokedexData()
  const followedKeys = useFavoriteKeys()

  const [filter, setFilter] = useState<InicioFilter>(() => parseVer(params.get("ver"), params.get("fav")) ?? "all")
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const urlSel = useRef<string | null>(parseSel(params.get("sel")))

  const feedLoading = reading.feed.state === "loading"
  const sample = reading.feed.state === "ready" && reading.feed.sample
  const spawns: PossibleSpawn[] = useMemo(() => (reading.feed.state === "ready" ? reading.feed.spawns : []), [reading.feed])

  const isFollowed = useCallback((s: PossibleSpawn) => followedKeys.has(favoriteKey(s.dex, s.form)), [followedKeys])
  const playerReady = player === "ready"
  const statusOf = useCallback((s: PossibleSpawn) => (playerReady ? getPokemonStatus(s.dex, s.form || "base") : null), [playerReady, pokedexData])
  const tileStatus = useCallback((s: PossibleSpawn): TileStatus => (player === "loading" ? "loading" : statusOf(s)), [player, statusOf])

  // A player filter waits for the player's data; until then the board shows everything.
  const effective: InicioFilter = filter === "all" || playerReady ? filter : "all"
  const shown = useMemo(() => filterSpawns(effective, spawns, statusOf, isFollowed), [effective, spawns, statusOf, isFollowed])
  const counts = useMemo(() => filterCounts(spawns, statusOf, isFollowed), [spawns, statusOf, isFollowed])

  // The address may name a signal once; it applies as soon as the reading has it.
  useEffect(() => {
    if (!urlSel.current || shown.length === 0) return
    const key = resolveSel(urlSel.current, shown)
    urlSel.current = null
    if (key) setSelectedKey(key)
  }, [shown])

  const selected = useMemo(() => keepSelection(selectedKey, shown, isFollowed), [selectedKey, shown, isFollowed])
  const byKey = useMemo(() => new Map(spawns.map((s) => [spawnKey(s), s] as const)), [spawns])
  const shownKey = previewKey && byKey.has(previewKey) ? previewKey : selected
  const spawn = shownKey ? (byKey.get(shownKey) ?? null) : null

  const onSelect = useCallback((key: string) => {
    setSelectedKey(key)
    syncUrl({ sel: selParam(key) })
  }, [])
  const onFilter = useCallback(
    (next: InicioFilter) => {
      setFilter(next)
      const nextSel = keepSelection(selected, filterSpawns(next === "all" || playerReady ? next : "all", spawns, statusOf, isFollowed), isFollowed)
      setSelectedKey(nextSel)
      syncUrl({ ver: verParam(next), sel: nextSel ? selParam(nextSel) : null })
    },
    [selected, playerReady, spawns, statusOf, isFollowed],
  )

  // New in this reading: the key set of the live reading against the one before it.
  const newKeys = useMemo(() => (sample ? new Set<string>() : diffKeys(reading.prevKeys, new Set(spawns.map(spawnKey)))), [sample, reading.prevKeys, spawns])

  // What the voice line names: the first followed signal, else the rarest. An unseen one is said by number.
  const ordered = useMemo(() => boardOrder(spawns), [spawns])
  const refOf = useCallback(
    (s: PossibleSpawn | undefined): VoiceRef | null => {
      if (!s) return null
      return statusOf(s) === 0 ? { unseenNo: String(s.dex).padStart(4, "0") } : { name: spawnLabel(t, s, false) }
    },
    [statusOf, t],
  )
  const followedRef = useMemo(() => refOf(ordered.find(isFollowed)), [ordered, isFollowed, refOf])
  const rarestRef = useMemo(() => refOf(ordered[0]), [ordered, refOf])

  const busy = reading.busy
  const onRefresh = useCallback(() => {
    if (busy) return
    void refetch()
    void reading.refresh()
  }, [busy, refetch, reading])
  const onRetryReading = useCallback(() => void reading.refresh(), [reading])
  const onRetryDex = useCallback(() => void refetch(), [refetch])

  return (
    <section aria-labelledby="ini-title" className="h-full overflow-y-auto">
      <div className="grid h-full grid-cols-[minmax(0,1fr)_420px] pk-compact:grid-cols-[minmax(0,1fr)_264px] pk-phone:h-auto pk-phone:grid-cols-1 pk-phone:grid-rows-[minmax(420px,60vh)_auto]">
        <InicioBoard
          feedLoading={feedLoading}
          sample={sample}
          lost={reading.lost}
          stale={reading.stale}
          spawns={spawns}
          shown={shown}
          filter={effective}
          counts={counts}
          player={player}
          followedCount={followedKeys.size}
          tileStatus={tileStatus}
          isFollowed={isFollowed}
          followedRef={followedRef}
          rarestRef={rarestRef}
          newKeys={newKeys}
          prevKeys={reading.prevKeys}
          changedAt={reading.changedAt}
          lastReadAt={reading.lastReadAt}
          busy={busy}
          selected={selected}
          onSelect={onSelect}
          onPreview={setPreviewKey}
          onFilter={onFilter}
          onRefresh={onRefresh}
          onRetryReading={onRetryReading}
          onRetryDex={onRetryDex}
        />
        <InicioPanel
          loading={feedLoading}
          spawn={spawn}
          status={spawn ? tileStatus(spawn) : null}
          sample={sample}
          stale={reading.stale}
          ordinal={shownKey ? ordinalOf(shownKey, shown) : null}
          empty={effective !== "all" && spawns.length > 0 ? "filtered" : "yet"}
          dexUnknown={player === "error"}
        />
      </div>
      <InicioBelow />
    </section>
  )
}
