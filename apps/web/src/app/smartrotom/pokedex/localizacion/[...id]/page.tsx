"use client"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { useGetPokemonByBiome } from "@/hooks/pokemon/useGetPokemonByBiome"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../../dexUtils"
import { ScreenShell } from "../../_components/ScreenShell"
import { BackLink } from "../../_components/RefDetail"
import { ScreenMessage, SkeletonRows } from "../../_components/ScreenState"
import type { PossibleSpawn } from "../../_components/PossibleSpawns"
import { SpawnTile } from "../../_components/SpawnTile"
import { getTranslatedBiomeName } from "@/utils/pokemonTranslations"
import { resolveBiome } from "../../_data/biomes"
import { favoriteKey, useFavoriteKeys } from "../../_hooks/useFavorites"
import { BookmarkIcon } from "@boffmedia/ui"
import { classifyRarity, RARITY_ORDER, type RarityTier } from "../../_utils/spawnRarity"
import { RARITY_META } from "../../_utils/dexMeta"

type BiomeSpawn = { dex: number; species?: string; form?: string; palette?: string; rarity?: number; percentage?: number }

/** Biome rows carry the same fields as a live spawn; an empty palette means none. */
function toSpawn(s: BiomeSpawn): PossibleSpawn {
  return { dex: s.dex, species: s.species ?? "", form: s.form || "base", palette: s.palette || "none", rarity: s.rarity ?? 0, percentage: s.percentage ?? Number.NaN } as PossibleSpawn
}

/** A segment that is not valid percent-encoding is already literal - keep it. */
function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** Commonest first, matching the within-method sort. */
const TIERS_COMMON_FIRST = [...RARITY_ORDER].reverse() as RarityTier[]

/** Splits an already-sorted list into rarity bands, dropping empty ones. */
function byTier(list: readonly BiomeSpawn[]) {
  const bands = new Map<RarityTier, BiomeSpawn[]>()
  for (const s of list) {
    const tier = classifyRarity(s.percentage ?? Number.NaN)
    bands.set(tier, [...(bands.get(tier) ?? []), s])
  }
  return TIERS_COMMON_FIRST.filter((tier) => bands.has(tier)).map((tier) => [tier, bands.get(tier)!] as const)
}

const chipBase =
  "min-h-8 rounded-md px-3 py-1 text-[0.8125rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300"
const chipIdle = `${chipBase} bg-white/[0.03] text-pk-surface-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:text-pk-surface-50`
const chipOn = `${chipBase} bg-pk-primary-400/[0.14] text-pk-primary-200 shadow-[inset_0_0_0_1px_rgba(251,146,60,.55)]`

export default function BiomeDetailPage() {
  // Catch-all, not [id]: two Terralith biomes carry a slash in their id
  // (`terralith:cave/fungal_caves`). A single dynamic segment cannot hold one,
  // and %2F does not survive - Next normalises it back to a separator and
  // redirects, so the slash has to stay a real separator and be rejoined here.
  //
  // useParams() hands back the segments still PERCENT-ENCODED, so `teras:x`
  // arrives as `teras%3Ax`. Left encoded it matches no translation key and the
  // API call re-encodes it to `%253A`, which is why every namespaced biome came
  // back empty. Decode per segment, after the split, never across it.
  const params = useParams<{ id: string | string[] }>()
  const segments = Array.isArray(params.id) ? params.id : params.id ? [params.id] : []
  const biomeId = segments.map(decodeSegment).join("/")
  const t = useTranslations("pokedex")
  const { pokemon, error } = useGetPokemonByBiome(biomeId) as { pokemon?: Record<string, BiomeSpawn[]>; error?: unknown }
  const { getPokemonStatus } = usePokedexData()
  const [hideSeen, setHideSeen] = useState(false)
  const [hideCaught, setHideCaught] = useState(false)
  const meta = resolveBiome(biomeId)
  const favoriteKeys = useFavoriteKeys()
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [urlRead, setUrlRead] = useState(false)
  // `?fav=1` keeps the view across Back and reloads; read after mount (the server has no URL).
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

  // The payload is grouped by spawn METHOD (standard, cave rock, curry…), not by biome: the
  // keys are labelled from spawns.json. Within a method, most likely encounters come first.
  const methodLabel = (key: string) => (t.has(key.toLowerCase()) ? t(key.toLowerCase()) : key)
  const groups = useMemo(
    () =>
      Object.entries(pokemon ?? {}).map(([method, list]) => [method, [...list].sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0))] as const),
    [pokemon],
  )
  const total = groups.reduce((a, [, s]) => a + s.length, 0)

  // The biome's own progress: distinct Pokémon (a species-form can spawn by several methods),
  // so the header answers "how much of this place have I registered" in one line.
  const progress = useMemo(() => {
    const seenKeys = new Set<string>()
    let caught = 0
    let seen = 0
    for (const [, list] of groups)
      for (const s of list) {
        const key = `${s.dex}:${s.form || "base"}`
        if (seenKeys.has(key)) continue
        seenKeys.add(key)
        const st = getPokemonStatus(s.dex, s.form || "base")
        if (st === PokedexStatus.CAUGHT || st === PokedexStatus.SHINY) caught++
        if (st !== PokedexStatus.UNSEEN) seen++
      }
    return { total: seenKeys.size, caught, seen }
  }, [groups, getPokemonStatus])

  // "Caught" includes shiny catches, the same rule as Nearby Spawns.
  const isHidden = (s: BiomeSpawn) => {
    const st = getPokemonStatus(s.dex, s.form || "base")
    const caught = st === PokedexStatus.CAUGHT || st === PokedexStatus.SHINY
    if (hideCaught && caught) return true
    if (hideSeen && st === PokedexStatus.SEEN) return true
    return false
  }

  const isFavorite = (s: BiomeSpawn) => favoriteKeys.has(favoriteKey(s.dex, s.form))
  const favoriteMatchCount = groups.reduce((n, [, list]) => n + list.filter(isFavorite).length, 0)

  let body: ReactNode
  if (!pokemon && error) body = <ScreenMessage tone="error" title={t("ref_load_error")} hint={t("ref_load_error_hint")} />
  else if (!pokemon) body = <SkeletonRows label={t("biome_loading")} rows={4} />
  else if (total === 0) body = <ScreenMessage title={t("biome_no_pokemon")} />
  else if (favoritesOnly && favoriteKeys.size === 0)
    body = (
      <ScreenMessage
        title={t("dexlist_favorites_empty")}
        hint={t("fav_none_hint")}
        action={
          <Link href="/smartrotom/pokedex/entrada" className={`${chipIdle} inline-flex items-center`}>
            {t("fav_browse")}
          </Link>
        }
      />
    )
  else if (favoritesOnly && favoriteMatchCount === 0)
    body = (
      <ScreenMessage
        title={t("fav_no_match_biome", { count: favoriteKeys.size })}
        hint={t("fav_no_match_biome_hint", { count: total })}
        action={
          <button type="button" onClick={() => setFavoritesOnly(false)} className={chipIdle}>
            {t("fav_show_all_encounters")}
          </button>
        }
      />
    )
  else {
    const sections = groups
      .map(([method, list]) => [method, list.filter((s) => (!favoritesOnly || isFavorite(s)) && !isHidden(s))] as const)
      .filter(([, list]) => list.length > 0)
    body =
      sections.length === 0 ? (
        <ScreenMessage
          title={t("biome_all_hidden")}
          action={
            <button
              type="button"
              onClick={() => {
                setHideSeen(false)
                setHideCaught(false)
              }}
              className={chipIdle}
            >
              {t("dexlist_filters_clear")}
            </button>
          }
        />
      ) : (
        sections.map(([method, list]) => (
          <section key={method} aria-labelledby={`method-${method}`} className="flex flex-col gap-4">
            <h2 id={`method-${method}`} className="m-0 flex items-baseline gap-2 border-b border-white/[0.08] pb-2 font-pk-display text-[1rem] font-semibold text-pk-surface-50">
              {methodLabel(method)}
              <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-500">{list.length}</span>
            </h2>
            {/* Rarity is said once per band instead of once per tile, which also keeps
                "Ultra raro" from wrapping the percentage onto its own line. */}
            {byTier(list).map(([tier, band]) => (
              <div key={tier} className="flex flex-col gap-1.5">
                <h3 className="m-0 flex items-baseline gap-2 font-sans text-[0.8125rem] font-semibold" style={{ color: RARITY_META[tier].fg }}>
                  {t(RARITY_META[tier].labelKey)}
                  <span className="font-pk-mono text-[0.6875rem] font-normal text-pk-surface-500">{band.length}</span>
                </h3>
                <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2 p-0 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]">
                  {band.map((s, i) => (
                    <li key={`${s.dex}-${s.form}-${s.palette}-${i}`}>
                      <SpawnTile
                        spawn={toSpawn(s)}
                        status={getPokemonStatus(s.dex, s.form || "base")}
                        tier={tier}
                        showTier={false}
                        markNew={false}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )
  }

  return (
    <ScreenShell>
      <BackLink href="/smartrotom/pokedex/localizacion" label={t("biome_back")} />
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-white/[0.08] pb-4 pl-4">
        <span aria-hidden="true" className="absolute bottom-4 left-0 top-0 w-[3px] rounded-full" style={{ background: meta.color }} />
        <div className="min-w-0">
          <h1 className="m-0 font-pk-display text-[1.625rem] font-bold tracking-tight text-pk-surface-50 sm:text-[1.75rem]">{getTranslatedBiomeName(biomeId, t)}</h1>
          {pokemon && total > 0 && (
            <p className="m-0 mt-1 font-pk-mono text-[0.8125rem] tabular-nums text-pk-surface-400">{t("biome_progress", progress)}</p>
          )}
        </div>
        <div role="group" aria-label={t("dexlist_filters")} className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`${favoritesOnly ? chipOn : chipIdle} inline-flex items-center gap-1.5`}
          >
            <BookmarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t("fav_only")}
          </button>
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/[0.1]" />
          <button type="button" aria-pressed={hideSeen} onClick={() => setHideSeen((v) => !v)} className={hideSeen ? chipOn : chipIdle}>
            {t("biome_hide_seen")}
          </button>
          <button type="button" aria-pressed={hideCaught} onClick={() => setHideCaught((v) => !v)} className={hideCaught ? chipOn : chipIdle}>
            {t("biome_hide_caught")}
          </button>
        </div>
      </div>
      {body}
    </ScreenShell>
  )
}
