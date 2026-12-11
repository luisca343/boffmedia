"use client"
import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { useGetPokemonByBiome } from "@/hooks/pokemon/useGetPokemonByBiome"
import { usePokedexData } from "@/hooks/usePokedexData"
import { PokedexStatus } from "../../dexUtils"
import { ScreenShell } from "../../_components/ScreenShell"
import { BackLink } from "../../_components/RefDetail"
import { ScreenMessage, SkeletonRows } from "../../_components/ScreenState"
import type { PossibleSpawn } from "../../_components/PossibleSpawns"
import { SpawnTile } from "../../_components/SpawnTile"
import { getTranslatedBiomeName } from "@/utils/pokemonTranslations"
import { useCrumbLabel } from "@/components/smartrotom/behavior/crumbLabels"
import { favoriteKey, useFavoriteKeys } from "../../_hooks/useFavorites"
import { BookmarkIcon } from "@boffmedia/ui"
import { FilterChip, Segmented } from "../../_components/ui"
import { classifyRarity, RARITY_ORDER, type RarityTier } from "../../_utils/spawnRarity"
import { RARITY_META } from "../../_utils/dexMeta"
import { anyTimes, matchesMoment, momentoFromSlots, MOMENTOS, momentoParam, parseMomento, type Momento } from "../_utils/momento"
import { useLiveReading } from "../../_hooks/LiveReading"
import { isHere } from "../../_utils/worldContext"
import { countUnits, isVariant, oneTilePerEntry, pokemonKey, tileKey, type Units } from "../_utils/biomeTiles"

type BiomeSpawn = { dex: number; species?: string; form?: string; palette?: string; rarity?: number; percentage?: number; times?: string[] }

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
  useCrumbLabel(biomeId, getTranslatedBiomeName(biomeId, t))
  const { pokemon, error } = useGetPokemonByBiome(biomeId) as { pokemon?: Record<string, BiomeSpawn[]>; error?: unknown }
  const { getPokemonStatus } = usePokedexData()
  const [hideSeen, setHideSeen] = useState(false)
  const [hideCaught, setHideCaught] = useState(false)
  const favoriteKeys = useFavoriteKeys()
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  // The time-of-day filter: what the address or a click chose (null = nothing chosen), else, in the game,
  // the moment it was when the page opened, else Todo. The game's own hour is read once for that default
  // and then left alone, so the next 30 s reading never moves a filter the player is looking at.
  const { place } = useLiveReading()
  const nowMomento = momentoFromSlots(place?.timeSlots)
  const [momentoChoice, setMomentoChoice] = useState<Momento | null>(null)
  const [autoMomento, setAutoMomento] = useState<Momento | null>(null)
  const momento: Momento = momentoChoice ?? autoMomento ?? "all"
  const setMomento = setMomentoChoice
  const [urlRead, setUrlRead] = useState(false)
  // `?fav=1` and `?momento=` keep the view across Back and reloads; read after mount (the server has no URL).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setFavoritesOnly(params.get("fav") === "1")
    const raw = params.get("momento")
    if (raw !== null) setMomentoChoice(parseMomento(raw))
    setUrlRead(true)
  }, [])
  useEffect(() => {
    if (urlRead && momentoChoice === null && autoMomento === null && nowMomento) setAutoMomento(nowMomento)
  }, [urlRead, momentoChoice, autoMomento, nowMomento])
  useEffect(() => {
    if (!urlRead) return
    const next = new URLSearchParams(window.location.search)
    if (favoritesOnly) next.set("fav", "1")
    else next.delete("fav")
    // Only a choice is written to the address; the in-game default is not, so a shared link carries no hour.
    const param = momentoParam(momentoChoice ?? "all")
    if (param) next.set("momento", param)
    else next.delete("momento")
    const qs = next.toString()
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url)
  }, [favoritesOnly, momentoChoice, urlRead])

  // The payload is grouped by spawn METHOD (standard, cave rock, curry…), not by biome: the
  // keys are labelled from spawns.json. Within a method, most likely encounters come first.
  const methodLabel = (key: string) => (t.has(key.toLowerCase()) ? t(key.toLowerCase()) : key)
  const groups = useMemo(
    () =>
      Object.entries(pokemon ?? {}).map(([method, list]) => [method, [...list].sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0))] as const),
    [pokemon],
  )
  const total = groups.reduce((a, [, s]) => a + s.length, 0)

  // An old API answers without times: no control, no claim (B-124). The address may still name a
  // momento; it only applies when the rows can answer it.
  const canFilterByTime = useMemo(() => anyTimes(groups.flatMap(([, list]) => list)), [groups])
  const activeMomento: Momento = canFilterByTime ? momento : "all"
  const momentoCount = useMemo(() => {
    if (activeMomento === "all") return 0
    const keys = new Set<string>()
    for (const [, list] of groups) for (const s of list) if (matchesMoment(s.times, activeMomento)) keys.add(tileKey(s))
    return keys.size
  }, [groups, activeMomento])

  // The biome's own progress: distinct Pokémon (a species-form can spawn by several methods) and, apart,
  // distinct variants. Captured and seen are about the Pokémon; a variant has no registration of its own.
  const progress = useMemo(() => {
    const all = groups.flatMap(([, list]) => list)
    const units = countUnits(all)
    const seenKeys = new Set<string>()
    let caught = 0
    let seen = 0
    for (const s of all) {
      if (isVariant(s)) continue
      const key = pokemonKey(s)
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const st = getPokemonStatus(s.dex, s.form || "base")
      if (st === PokedexStatus.CAUGHT || st === PokedexStatus.SHINY) caught++
      if (st !== PokedexStatus.UNSEEN) seen++
    }
    return { units, caught, seen }
  }, [groups, getPokemonStatus])
  const unitsText = (u: Units) => (u.variants > 0 ? t("biome_units_variants", u) : t("biome_units", u))

  // "Caught" includes shiny catches, the same rule as Nearby Spawns. The Pokédex registers species-forms,
  // so a variant is hidden by the status of its Pokémon: that is the only status it has.
  const isHidden = (s: BiomeSpawn) => {
    const st = getPokemonStatus(s.dex, s.form || "base")
    const caught = st === PokedexStatus.CAUGHT || st === PokedexStatus.SHINY
    if (hideCaught && caught) return true
    if (hideSeen && st === PokedexStatus.SEEN) return true
    return false
  }

  const isFavorite = (s: BiomeSpawn) => favoriteKeys.has(favoriteKey(s.dex, s.form))
  const favoriteMatchCount = groups.reduce((n, [, list]) => n + list.filter(isFavorite).length, 0)

  // One tile per spawn entry (species-form-palette), each under its own rarity band and time filter with
  // its own chance. Pokémon and variants are counted apart everywhere: the header counts the biome's, the
  // line under it what the filters leave, a group head its own, and a group's rarity bands add up to
  // that group's Pokémon plus variants.
  const sections = groups
    .map(([method, list]) => {
      const rows = oneTilePerEntry(list.filter((s) => !(favoritesOnly && !isFavorite(s)) && !isHidden(s) && matchesMoment(s.times, activeMomento)))
      return [method, rows] as const
    })
    .filter(([, list]) => list.length > 0)
  const shown = countUnits(sections.flatMap(([, list]) => list))
  const here = isHere(place, biomeId)
  const filtered = activeMomento !== "all" || favoritesOnly || hideSeen || hideCaught

  let body: ReactNode
  if (!pokemon && error) body = <ScreenMessage tone="error" title={t("ref_load_error")} hint={t("ref_load_error_hint")} />
  else if (!pokemon) body = <SkeletonRows label={t("biome_loading")} rows={4} />
  else if (total === 0) body = <ScreenMessage title={t("biome_no_pokemon")} />
  else if (activeMomento !== "all" && momentoCount === 0)
    body = (
      <ScreenMessage
        title={t("habitats.momentoEmpty", { momento: t(`habitats.momentoWord.${activeMomento}`) })}
        action={<FilterChip onClick={() => setMomento("all")}>{t("habitats.momento.all")}</FilterChip>}
      />
    )
  else if (favoritesOnly && favoriteKeys.size === 0)
    body = (
      <ScreenMessage
        title={t("dexlist_favorites_empty")}
        hint={t("fav_none_hint")}
        action={
          <FilterChip href="/smartrotom/pokedex/entrada">
            {t("fav_browse")}
          </FilterChip>
        }
      />
    )
  else if (favoritesOnly && favoriteMatchCount === 0)
    body = (
      <ScreenMessage
        title={t("fav_no_match_biome", { count: favoriteKeys.size })}
        hint={t("fav_no_match_biome_hint", { count: progress.units.pokemon })}
        action={
          <FilterChip onClick={() => setFavoritesOnly(false)}>
            {t("fav_show_all_encounters")}
          </FilterChip>
        }
      />
    )
  else {
    // A species-form can spawn by several methods and counts once in each group: say so on the
    // heading where it is true, so the group numbers never look like a miscount.
    const groupsOf = new Map<string, number>()
    for (const [, list] of sections) for (const k of new Set(list.filter((s) => !isVariant(s)).map(pokemonKey))) groupsOf.set(k, (groupsOf.get(k) ?? 0) + 1)
    const alsoElsewhere = (list: readonly BiomeSpawn[]) => new Set(list.filter((s) => !isVariant(s)).map(pokemonKey).filter((k) => (groupsOf.get(k) ?? 0) > 1)).size
    body =
      sections.length === 0 ? (
        <ScreenMessage
          title={t("biome_all_hidden")}
          action={
            <FilterChip
              onClick={() => {
                setHideSeen(false)
                setHideCaught(false)
              }}
            >
              {t("dexlist_filters_clear")}
            </FilterChip>
          }
        />
      ) : (
        sections.map(([method, list]) => (
          <section key={method} aria-labelledby={`method-${method}`} className="flex flex-col gap-4 pk-compact:gap-2.5">
            <h2 id={`method-${method}`} className="m-0 flex items-baseline gap-2 border-b border-white/[0.08] pb-1.5 font-pk-display text-[1rem] font-semibold text-pk-surface-50">
              {methodLabel(method)}
              <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-500">{unitsText(countUnits(list))}</span>
              {alsoElsewhere(list) > 0 && <span className="text-[0.75rem] font-normal text-pk-surface-400">{t("habitats.alsoElsewhere", { count: alsoElsewhere(list) })}</span>}
            </h2>
            {/* Rarity is said once per band instead of once per tile, which also keeps
                "Ultra raro" from wrapping the percentage onto its own line. */}
            {byTier(list).map(([tier, band]) => (
              <div key={tier} className="flex flex-col gap-1.5">
                <h3 className="m-0 flex items-baseline gap-2 font-sans text-[0.8125rem] font-semibold" style={{ color: RARITY_META[tier].fg }}>
                  {t(RARITY_META[tier].labelKey)}
                  <span className="font-pk-mono text-[0.75rem] font-normal text-pk-surface-400">{band.length}</span>
                </h3>
                <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2 p-0 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]">
                  {band.map((s, i) => (
                    <li key={`${tileKey(s)}-${i}`}>
                      <SpawnTile
                        spawn={toSpawn(s)}
                        status={getPokemonStatus(s.dex, s.form || "base")}
                        tier={tier}
                        showTier={false}
                        markNew={false}
                        hash="spawns"
                        variantTag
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
      <div className="flex flex-col gap-2 border-b border-white/[0.08] pb-3 pk-compact:gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5">
          <h1 className="m-0 font-pk-display text-[1.625rem] font-bold tracking-tight text-pk-surface-50 pk-compact:text-[1.375rem]">{getTranslatedBiomeName(biomeId, t)}</h1>
          {/* In the game the tag's room is always kept, so walking in or out of the biome moves nothing. */}
          {place?.biome && (
            <span
              aria-hidden={!here}
              className={`self-center rounded-[5px] bg-pk-key px-1.5 py-px text-[0.75rem] font-semibold leading-4 text-pk-key-ink ${here ? "" : "invisible"}`}
            >
              {t("habitats.here")}
            </span>
          )}
          {pokemon && total > 0 && <p className="m-0 font-pk-mono text-[0.8125rem] tabular-nums text-pk-surface-400">{t("biome_progress", { units: unitsText(progress.units), caught: progress.caught, seen: progress.seen })}</p>}
        </div>
        {/* The line keeps its height whether or not a filter is on, so the head never moves. */}
        {pokemon && total > 0 && (
          <p role="status" className="m-0 min-h-5 text-[0.8125rem] text-pk-surface-300">
            {!filtered
              ? ""
              : activeMomento === "all"
                ? t("habitats.countFiltered", { shown: unitsText(shown), total: unitsText(progress.units) })
                : `${t("habitats.count", { shown: unitsText(shown), total: unitsText(progress.units), momento: t(`habitats.momentoWord.${activeMomento}`) })}${activeMomento === nowMomento ? ` · ${t("habitats.now").toLowerCase()}` : ""}`}
          </p>
        )}
        <div role="group" aria-label={t("dexlist_filters")} className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {canFilterByTime && (
            <Segmented
              label={t("habitats.momentoLabel")}
              mode="radio"
              value={activeMomento}
              onChange={(value) => setMomento(parseMomento(value))}
              options={MOMENTOS.map((m) => {
                const isNow = m !== "all" && m === nowMomento
                return {
                  value: m,
                  // The current hour is underlined with a dotted rule: it adds no width, so the clock moving the mark moves nothing.
                  label: isNow ? (
                    <span className="underline decoration-dotted decoration-2 underline-offset-[5px]">
                      {t(`habitats.momento.${m}`)}
                      <span className="sr-only"> · {t("habitats.now")}</span>
                    </span>
                  ) : (
                    t(`habitats.momento.${m}`)
                  ),
                  title: isNow ? `${t("habitats.now")} · ${t("habitats.nowTitle")}` : undefined,
                }
              })}
              className="[&>*]:px-2.5 pk-compact:[&>*]:px-2"
            />
          )}
          <FilterChip pressed={favoritesOnly} onClick={() => setFavoritesOnly((v) => !v)} className="pk-compact:px-2.5 pk-compact:text-[0.75rem]">
            <BookmarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t("fav_only")}
          </FilterChip>
          <FilterChip pressed={hideSeen} onClick={() => setHideSeen((v) => !v)} className="pk-compact:px-2.5 pk-compact:text-[0.75rem]">
            {t("biome_hide_seen")}
          </FilterChip>
          <FilterChip pressed={hideCaught} onClick={() => setHideCaught((v) => !v)} className="pk-compact:px-2.5 pk-compact:text-[0.75rem]">
            {t("biome_hide_caught")}
          </FilterChip>
        </div>
      </div>
      {body}
    </ScreenShell>
  )
}
