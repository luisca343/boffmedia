"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { BookmarkIcon } from "@boffmedia/ui"
import { favoriteKey, useFavoriteKeys } from "../_hooks/useFavorites"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../dexUtils"
import { ScreenShell } from "../_components/ScreenShell"
import { PageHead, MetaStat } from "../_components/PageHead"
import { SpawnTile } from "../_components/SpawnTile"
import { ScreenMessage } from "../_components/ScreenState"
import { RARITY_META } from "../_utils/dexMeta"
import type { PossibleSpawn } from "../_components/PossibleSpawns"
import { DexChromeStyles } from "../_components/DexChromeStyles"
import { DexHomeStyles } from "../_components/DexHomeStyles"
import { RARITY_ORDER, byRarity, classifyRarity, spawnKey, type RarityTier } from "../_utils/spawnRarity"
import { useCountdown, useLiveSpawns } from "../_hooks/useLiveSpawns"

const chipBase =
  "min-h-8 rounded-md px-3 py-1 text-[0.8125rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300"
const chipIdle = `${chipBase} bg-white/[0.03] text-pk-surface-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:text-pk-surface-50`
const chipOn = `${chipBase} bg-pk-primary-400/[0.14] text-pk-primary-200 shadow-[inset_0_0_0_1px_rgba(251,146,60,.55)]`

/**
 * Nearby spawns: what can appear around the player right now, rarest first. Reads the same
 * feed as the home radar (useLiveSpawns), so outside the game it shows the placeholder list
 * and SAYS so — no tiers, no percentages — instead of passing it off as live data.
 */
export default function SpawnsPage() {
  const t = useTranslations("pokedex")
  const { feed, nextAt } = useLiveSpawns()
  const seconds = useCountdown(nextAt)
  const [hideCaught, setHideCaught] = useState(false)
  const [hideSeen, setHideSeen] = useState(false)
  const { getPokemonStatus } = usePokedexData()
  // `?fav=1` (set by the home radar) opens with "favourites only" on; toggling keeps the URL in
  // sync so Back and reloads land on the same view.
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [urlRead, setUrlRead] = useState(false)
  const favoriteKeys = useFavoriteKeys()
  // Read after mount (not during render): the server has no URL to agree with.
  useEffect(() => {
    setFavoritesOnly(new URLSearchParams(window.location.search).get("fav") === "1")
    setUrlRead(true)
  }, [])
  useEffect(() => {
    if (!urlRead) return
    const next = new URLSearchParams(window.location.search)
    if (favoritesOnly) next.set("fav", "1")
    else next.delete("fav")
    const qs = next.toString()
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url)
  }, [favoritesOnly, urlRead])

  const ready = feed.state === "ready"
  const sample = ready && feed.sample
  const spawns = ready ? [...feed.spawns].sort(byRarity) : []

  // "Caught" includes shiny catches, the same rule as the biome pages.
  const isHidden = (s: PossibleSpawn) => {
    const st = getPokemonStatus(s.dex, s.form || "base")
    if (hideCaught && (st === PokedexStatus.CAUGHT || st === PokedexStatus.SHINY)) return true
    if (hideSeen && st === PokedexStatus.SEEN) return true
    return false
  }
  const isFavorite = (s: PossibleSpawn) => favoriteKeys.has(favoriteKey(s.dex, s.form))
  const favoriteMatches = favoritesOnly ? spawns.filter(isFavorite) : spawns
  const visible = favoriteMatches.filter((s) => !isHidden(s))

  const grouped: Partial<Record<RarityTier, PossibleSpawn[]>> = {}
  if (!sample) for (const s of visible) (grouped[classifyRarity(s.percentage)] ??= []).push(s)

  const tile = (s: PossibleSpawn, i: number, tier?: RarityTier) => (
    <SpawnTile key={spawnKey(s)} spawn={s} tier={tier} index={i} sample={sample} status={getPokemonStatus(s.dex, s.form || "base")} />
  )
  const grid = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2"

  return (
    <ScreenShell>
      <DexChromeStyles />
      <DexHomeStyles />
      <PageHead
        title={t("spawns_title")}
        desc={t("spawns_desc")}
        meta={
          <>
            <MetaStat label={t("spawns_visible")} value={visible.length} />
            {!sample && seconds !== null && (
              <span className="font-pk-mono text-pk-surface-400" aria-live="off">
                ⟳ {seconds}s
              </span>
            )}
          </>
        }
      />

      {sample && (
        <p role="note" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 border-l-2 border-pk-surface-400 pl-3 text-[0.8125rem] text-pk-surface-300">
          <b className="font-semibold text-pk-surface-50">{t("home.spawns.sampleChip")}</b>
          {t("home.spawns.sampleHint")}
        </p>
      )}

      <div className="dex-scope flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setFavoritesOnly((v) => !v)} aria-pressed={favoritesOnly} className={`${favoritesOnly ? chipOn : chipIdle} inline-flex items-center gap-1.5`}>
          <BookmarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {t("fav_only")}
        </button>
        <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/[0.1]" />
        <span className="font-pk-mono text-[0.625rem] uppercase tracking-[0.12em] text-pk-surface-500">{t("spawns_hide")}</span>
        <button type="button" onClick={() => setHideCaught((c) => !c)} aria-pressed={hideCaught} className={hideCaught ? chipOn : chipIdle}>
          {t("spawns_captured")}
        </button>
        <button type="button" onClick={() => setHideSeen((c) => !c)} aria-pressed={hideSeen} className={hideSeen ? chipOn : chipIdle}>
          {t("spawns_seen")}
        </button>
        {ready && (
          <span className="basis-full font-pk-mono text-[0.75rem] text-pk-surface-500 sm:ml-auto sm:basis-auto">
            {t("spawns_visible_of")} <b className="text-pk-surface-100">{visible.length}</b> {t("spawns_of")} {spawns.length}
          </span>
        )}
      </div>

      {!ready ? (
        <div aria-busy="true" aria-label={t("spawns_loading")} className={grid}>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="h-[8.5rem] animate-pulse rounded-lg bg-white/[0.025] motion-reduce:animate-none" />
          ))}
        </div>
      ) : favoritesOnly && favoriteKeys.size === 0 ? (
        <ScreenMessage
          title={t("dexlist_favorites_empty")}
          hint={t("fav_none_hint")}
          action={
            <Link href="/smartrotom/pokedex/entrada" className={chipIdle + " inline-flex items-center"}>
              {t("fav_browse")}
            </Link>
          }
        />
      ) : favoritesOnly && spawns.length > 0 && favoriteMatches.length === 0 ? (
        <ScreenMessage
          title={t(sample ? "fav_no_match_sample" : "fav_no_match_nearby", { count: favoriteKeys.size })}
          hint={t("fav_no_match_hint", { count: spawns.length })}
          action={
            <button type="button" onClick={() => setFavoritesOnly(false)} className={chipIdle}>
              {t("fav_show_all_spawns")}
            </button>
          }
        />
      ) : visible.length === 0 ? (
        <ScreenMessage
          title={spawns.length === 0 ? t("spawns_no_pokemon") : t("spawns_all_hidden")}
          action={
            spawns.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setHideCaught(false)
                  setHideSeen(false)
                }}
                className={chipIdle}
              >
                {t("dexlist_filters_clear")}
              </button>
            ) : null
          }
        />
      ) : sample ? (
        <div className={`dex-scope ${grid}`}>{visible.map((s, i) => tile(s, i))}</div>
      ) : (
        RARITY_ORDER.map((gid) => {
          const items = grouped[gid]
          if (!items?.length) return null
          const meta = RARITY_META[gid]
          return (
            <section key={gid} aria-labelledby={`tier-${gid}`} className="dex-scope flex flex-col gap-2.5">
              <h2 id={`tier-${gid}`} className="m-0 flex items-baseline gap-2 border-b border-white/[0.08] pb-2 font-pk-display text-[1rem] font-semibold" style={{ color: meta.fg }}>
                {t(meta.labelKey)}
                <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-500">{items.length}</span>
              </h2>
              <div className={grid}>{items.map((s, i) => tile(s, i, gid))}</div>
            </section>
          )
        })
      )}
    </ScreenShell>
  )
}
