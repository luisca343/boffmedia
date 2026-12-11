"use client"
import { useState, useEffect, useId, useCallback, useMemo, useRef, type CSSProperties, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
// unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, always beside its word)
import { SearchIcon, BookmarkIcon, ChevronDownIcon, X as XIcon, SparklesIcon } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useGetAllMoves } from "@/hooks/pokemon/useGetAllMoves"
import { useGetAllAbilities } from "@/hooks/pokemon/useGetAllAbilities"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { getMoveTranslationKey } from "@/utils/pokemonTranslations"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import type { Pokemon } from "@/types/Pokemon"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { Button, FilterChip, Input, inputClass, Segmented } from "../../../_components/ui"
import { FollowMark } from "../../../_components/DexBrand"
import { DexCombobox } from "../../../_components/DexCombobox"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { ScrollStrip } from "../../../_components/ScrollStrip"
import { ScreenShell } from "../../../_components/ScreenShell"
import { MetaStat, PageHead } from "../../../_components/PageHead"
import { DexHomeStyles } from "../../../_components/DexHomeStyles"
import { PokeballIcon, TypeChip, TypeChips, TypeFilter, TypeGlyph } from "../../../_components/ui"
import { useFavorites } from "../../../_hooks/useFavorites"
import { useCatalogue, formTypes } from "../../../_hooks/useCatalogue"
import { useDexBreakdown, collectibleForms, hasForm, preferredRegisteredForm, type DexBreakdown } from "../../../_hooks/useDexBreakdown"
import { useTypeAccent } from "../../../_hooks/useTypeAccent"
import { accentStyle, resolveAccent } from "../../../_utils/typeAccent"
import { ALL_TYPES, TYPE_COLORS, TYPE_LABEL_KEYS } from "../../../_utils/typeColors"
import { STATUS_META } from "../../../_utils/dexMeta"
import { entryLabel, speciesLabel } from "../../../_utils/entryNames"
import { generationLabel, regionName, TERAS_GENERATION } from "../../../_utils/generation"
import { narrowByLearners, toLearners, type Learners } from "../_utils/listFilters"

type Unit = "species" | "forms"
type Show = "all" | "caught" | "missing" | "unseen"
type CellStatus = "caught" | "seen" | "unseen"
type Entry = { key: string; p: Pokemon; form: string; status: CellStatus; shiny: boolean; label: string }

let columnFilters: Partial<ReturnType<typeof readFilters>> | null = null

const SHOWS: Show[] = ["all", "caught", "missing", "unseen"]
const SCROLL_KEY = "pk-dexlist:scroll"
const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
const dexNo = (dex: number) => String(dex).padStart(4, "0")

/**
 * Everything that narrows the index lives in the query string, so other screens can deep-link
 * into it and Back from an entry lands on the same view: `?q=`, `?fav=1`, `?gen=3`, `?type=fire`,
 * `?status=caught|missing|unseen` (`seen`, from older links, reads as missing) and `?view=forms`.
 * Kept in sync with `history.replaceState` — no navigation.
 */
function readFilters(params: URLSearchParams | null) {
  const gen = Number.parseInt(params?.get("gen") ?? "", 10)
  const type = params?.get("type")?.toLowerCase() ?? ""
  const status = params?.get("status") ?? ""
  return {
    q: params?.get("q") ?? "",
    fav: params?.get("fav") === "1",
    gen: Number.isFinite(gen) && gen > 0 ? gen : null,
    type: ALL_TYPES.includes(type) ? type : null,
    show: (status === "seen" ? "missing" : (SHOWS as string[]).includes(status) ? status : "all") as Show,
    unit: (params?.get("view") === "forms" ? "forms" : "species") as Unit,
    move: readKey(params?.get("aprende")),
    ability: readKey(params?.get("habilidad")),
  }
}

/** A move or ability name from the URL: plain text of a sane length, anything else is ignored. */
function readKey(raw: string | null | undefined): string | null {
  const key = raw?.trim() ?? ""
  return key.length > 0 && key.length <= 60 && !/[\u0000-\u001f/\\?#]/.test(key) ? key : null
}

type LearnerStatus = "idle" | "loading" | "error" | "unknown" | "ready"

/**
 * Who learns a move / has an ability, from the existing `move/:name/pokemon` and `ability/:name/pokemon`
 * reads. The answer carries the key it was asked for, so a stale one is never taken for the current
 * filter; until it lands (or when it fails) the caller keeps the list as it was.
 */
function useLearners(kind: "move" | "ability", key: string | null) {
  const [state, setState] = useState<{ key: string; status: "loading" | "error" | "unknown" | "ready"; learners: Learners | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!key) return
    let live = true
    setState({ key, status: "loading", learners: null })
    const read = kind === "move" ? PokemonService.getPokemonByMove : PokemonService.getPokemonByAbility
    read(key)
      .then((res) => {
        // 404 = the API does not know the name: an unknown filter, not a read that failed (retrying cannot help).
        if (live) setState(res.success === true ? { key, status: "ready", learners: toLearners(res.data ?? []) } : { key, status: res.statusCode === 404 ? "unknown" : "error", learners: null })
      })
      .catch(() => {
        if (live) setState({ key, status: "error", learners: null })
      })
    return () => {
      live = false
    }
  }, [kind, key, attempt])
  const status: LearnerStatus = !key ? "idle" : state?.key === key ? state.status : "loading"
  return { status, learners: status === "ready" ? (state?.learners ?? null) : null, retry: () => setAttempt((n) => n + 1) }
}


/**
 * Everything the Pokémon index and the entry's list column share: the filters (`syncUrl` keeps
 * them in the query string, as the index does), the entries in dex order with their state, and
 * the tallies. Signed out it is a plain catalogue.
 */
function useDexList({ syncUrl }: { syncUrl: boolean }) {
  const t = useTranslations("pokedex")
  const searchParams = useSearchParams()
  const pathname = usePathname()
  // The entry column is remounted by every navigation: its filters ride in a module variable, not the URL.
  const [initial] = useState(() => (syncUrl ? readFilters(searchParams) : { ...readFilters(null), ...columnFilters }))
  const [searchQuery, setSearchQuery] = useState(initial.q)
  const [onlyFavorites, setOnlyFavorites] = useState(initial.fav)
  const [gen, setGen] = useState<number | null>(initial.gen)
  const [type, setType] = useState<string | null>(initial.type)
  const [show, setShow] = useState<Show>(initial.show)
  const [unit, setUnit] = useState<Unit>(initial.unit)
  const [move, setMove] = useState<string | null>(initial.move ?? null)
  const [ability, setAbility] = useState<string | null>(initial.ability ?? null)
  const moveInput = useRef<HTMLInputElement | null>(null)
  const abilityInput = useRef<HTMLInputElement | null>(null)
  // The two lists validate a name before its learners are asked for: an unknown ?aprende= / ?habilidad= never reaches the API.
  const movesList = useGetAllMoves()
  const abilitiesList = useGetAllAbilities()
  const moveKey = !move ? null : movesList.moves?.some((m) => m.name === move) ? move : null
  const abilityKey = !ability ? null : abilitiesList.abilities?.some((a) => a.name === ability) ? ability : null
  const moveLearn = useLearners("move", moveKey)
  const abilityLearn = useLearners("ability", abilityKey)
  const favorites = useFavorites()
  const favoriteDex = useMemo(() => new Set(favorites.map((key) => Number(key.split(":")[0]))), [favorites])
  const favoriteKeys = useMemo(() => new Set(favorites), [favorites])
  const catalogue = useCatalogue()
  const { breakdown } = useDexBreakdown()
  const { pokedexData, isLoading: dexLoading, error: dexError } = usePokedexData()
  const uuid = useRotomUuid()
  const { status: authStatus } = useBoffSession()
  const signedOut = authStatus === "unauthenticated" || (authStatus === "authenticated" && !uuid)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const accent = useTypeAccent(resolveAccent(type ? [type] : []))

  useEffect(() => {
    if (!syncUrl) {
      columnFilters = { q: searchQuery, fav: onlyFavorites, gen, type, show, unit, move, ability }
      return
    }
    const next = new URLSearchParams(window.location.search)
    const put = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key))
    put("q", searchQuery.trim() || null)
    put("fav", onlyFavorites ? "1" : null)
    put("gen", gen === null ? null : String(gen))
    put("type", type)
    put("status", show === "all" ? null : show)
    put("view", unit === "forms" ? "forms" : null)
    put("aprende", move)
    put("habilidad", ability)
    put("filters", null) // retired ?filters=open (the old inline type panel)
    const qs = next.toString()
    const url = `${pathname ?? window.location.pathname}${qs ? `?${qs}` : ""}`
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url)
  }, [syncUrl, searchQuery, onlyFavorites, gen, type, show, unit, move, ability, pathname])

  // Signed out (or before the dex lands) every entry is unseen; the catalogue still lists them.
  const caughtForms = breakdown?.caughtForms
  const seenForms = breakdown?.seenForms
  const shinyDex = useMemo(() => new Set((pokedexData?.shinyPokemon ?? []).map((k) => Number.parseInt(k.split(":")[0], 10))), [pokedexData])
  const shinyKeys = useMemo(() => new Set(pokedexData?.shinyPokemon ?? []), [pokedexData])

  const pool = useMemo(
    () =>
      catalogue
        .filter((p) => !((p.forms?.[0]?.tags ?? []) as string[]).includes("undexable"))
        .filter((p) => (gen === null ? true : Number(p.generation) === gen))
        .sort((a, b) => a.dex - b.dex),
    [catalogue, gen],
  )

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = []
    for (const p of pool) {
      if (unit === "species") {
        if (type && !formTypes(p).includes(type)) continue
        const status: CellStatus = breakdown?.caughtDex.has(p.dex) ? "caught" : breakdown?.seenDex.has(p.dex) ? "seen" : "unseen"
        const form = status === "unseen" ? "base" : preferredRegisteredForm(p, caughtForms, seenForms)
        out.push({ key: String(p.dex), p, form, status, shiny: shinyDex.has(p.dex), label: status === "unseen" ? "???" : speciesLabel(t, p.name) })
        continue
      }
      for (const form of collectibleForms(p)) {
        if (type && !formTypes(p, form).includes(type)) continue
        const status: CellStatus = caughtForms && hasForm(caughtForms, p, form) ? "caught" : seenForms && hasForm(seenForms, p, form) ? "seen" : "unseen"
        out.push({
          key: `${p.dex}:${form}`,
          p,
          form,
          status,
          shiny: shinyKeys.has(`${p.dex}:${form}`),
          label: status !== "unseen" ? entryLabel(t, p.name, form) : breakdown?.seenDex.has(p.dex) ? speciesLabel(t, p.name) : "???",
        })
      }
    }
    return out
  }, [pool, unit, type, breakdown, caughtForms, seenForms, shinyDex, shinyKeys, t])

  const tally = useMemo(() => {
    let caught = 0
    let seen = 0
    for (const e of entries) {
      if (e.status === "caught") caught++
      if (e.status !== "unseen") seen++
    }
    return { caught, seen, total: entries.length }
  }, [entries])

  const query = searchQuery.trim().toLowerCase().replace(/^#/, "")
  const matched = entries.filter((e) => {
    if (onlyFavorites && !(unit === "species" ? favoriteDex.has(e.p.dex) : favoriteKeys.has(`${e.p.dex}:${e.form}`))) return false
    if (show === "caught" && e.status !== "caught") return false
    if (show === "missing" && e.status === "caught") return false
    if (show === "unseen" && e.status !== "unseen") return false
    if (!query) return true
    if (dexNo(e.p.dex).includes(query) || String(e.p.dex) === query) return true
    // Names only match once seen: searching must not reveal who an undiscovered entry is.
    if (e.status === "unseen") return query === "???"
    return e.label.toLowerCase().includes(query) || e.p.name.toLowerCase().includes(query)
  })
  // The move and ability filters join once their answers are in; until then the list stays as it was.
  const narrowed = narrowByLearners(matched, unit, moveLearn.learners, abilityLearn.learners)
  const visible = narrowed.rows
  const noData = narrowed.noData

  // Back from an entry restores the scroll position for the same query string.
  const listSettled = catalogue.length > 0 && (pokedexData != null || !dexLoading)
  const scrollKey = `${SCROLL_KEY}:${typeof window === "undefined" ? "" : window.location.search}`
  useEffect(() => {
    if (!listSettled) return
    const el = scrollRef.current
    if (!el) return
    const saved = Number(sessionStorage.getItem(`${SCROLL_KEY}:${window.location.search}`))
    if (saved > 0) requestAnimationFrame(() => (el.scrollTop = saved))
  }, [listSettled, scrollKey])

  const clearAll = () => {
    setSearchQuery("")
    setOnlyFavorites(false)
    setType(null)
    setShow("all")
    setMove(null)
    setAbility(null)
  }

  const chips: { key: string; label: ReactNode; name: string; clear: () => void }[] = []
  if (query) chips.push({ key: "q", name: `“${searchQuery.trim()}”`, label: `“${searchQuery.trim()}”`, clear: () => setSearchQuery("") })
  if (onlyFavorites) chips.push({ key: "fav", name: t("dexlist_favorites"), label: t("dexlist_favorites"), clear: () => setOnlyFavorites(false) })
  if (type !== null) chips.push({ key: "type", name: t(`type_${type}`), label: <TypeChip type={type} size="sm" />, clear: () => setType(null) })

  const showLabel: Record<Show, string> = {
    all: t("home.dex.showAll"),
    caught: t("home.dex.showCaught"),
    missing: t("home.dex.showMissing"),
    unseen: t("dexlist_filter_unseen"),
  }
  const showCount: Record<Show, number> = { all: tally.total, caught: tally.caught, missing: tally.total - tally.caught, unseen: tally.total - tally.seen }
  const loading = catalogue.length === 0
  const failed = !loading && !breakdown && Boolean(dexError) && !dexLoading && !signedOut

  return { movesList, abilitiesList, t, searchParams, pathname, searchQuery, setSearchQuery, onlyFavorites, setOnlyFavorites, gen, setGen, type, setType, show, setShow, unit, setUnit, move, setMove, ability, setAbility, moveLearn, abilityLearn, moveInput, abilityInput, noData, favorites, favoriteDex, favoriteKeys, catalogue, breakdown, pokedexData, dexLoading, dexError, signedOut, scrollRef, accent, pool, entries, tally, query, visible, listSettled, clearAll, chips, showLabel, showCount, loading, failed, shinyKeys }
}

/**
 * The Pokémon index, which is also the living dex. Region tabs on top, the player's progress for
 * the region (species and forms) under them, then every species — or every collectible form — in
 * dex order. Signed out it is a plain catalogue. /coleccion redirects here.
 */
export default function PokemonList() {
  const d = useDexList({ syncUrl: true })
  const { t, searchQuery, setSearchQuery, onlyFavorites, setOnlyFavorites, gen, setGen, type, setType, show, setShow, unit, setUnit, favorites, catalogue, breakdown, signedOut, scrollRef, accent, pool, tally, visible, chips, showLabel, showCount, loading, failed, clearAll } = d
  return (
    <div className="dex-scope dex-accent-root h-full" style={accentStyle(accent)}>
      <DexHomeStyles />
      <ScreenShell scrollRef={scrollRef}>
        <PageHead
          dense
          title={t("index.title")}
          desc={t("index.desc")}
          meta={!loading ? <MetaStat label={unit === "forms" ? t("index.formsResults") : t("dexlist_results")} value={visible.length} /> : undefined}
        />

        <div className="dex-index-head flex min-w-0 flex-col">
          <RegionTabs breakdown={breakdown} catalogue={catalogue} gen={gen} unit={unit} onGen={setGen} signedOut={signedOut} />
          <Progress breakdown={breakdown} gen={gen} type={type} tally={tally} unit={unit} pool={pool} signedOut={signedOut} failed={failed} />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="min-w-0 basis-full lg:basis-0 lg:flex-1 pk-compact:basis-44 pk-compact:flex-1">
              <span className="sr-only">{t("dexlist_search_placeholder")}</span>
              <Input
                type="search"
                size="md"
                icon={<SearchIcon className="h-4 w-4" />}
                placeholder={t("dexlist_search_placeholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            <Segmented
              label={t("index.unitAria")}
              value={unit}
              onChange={(u) => setUnit(u as Unit)}
              options={[
                { value: "species", label: t("index.unitSpecies") },
                { value: "forms", label: t("index.unitForms") },
              ]}
            />
            <Segmented
              label={t("home.dex.showAria")}
              value={show}
              onChange={(s) => setShow(s as Show)}
              options={SHOWS.map((s) => ({
                value: s,
                label: showLabel[s],
                count: !signedOut && breakdown ? showCount[s] : undefined,
              }))}
            />
            <Button
              variant={onlyFavorites ? "soft" : "neutral"}
              aria-pressed={onlyFavorites}
              title={t("dexlist_favorites_filter")}
              onClick={() => setOnlyFavorites((v) => !v)}
            >
              <BookmarkIcon className="h-4 w-4" />
              <span className="max-sm:sr-only">{t("dexlist_favorites")}</span>
            </Button>
            <TypeFilter
              value={type}
              onChange={setType}
              label={t("dexlist_filter_type")}
              anyLabel={t("moves_any_type")}
              align="end"
            />
            <LearnCombos d={d} size="md" wrapperClassName="w-40" />
          </div>

          <LearnChips d={d} withLine />

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" aria-label={t("dexlist_active_filters")} role="group">
              {chips.map((chip) => (
                <FilterChip key={chip.key} onClick={chip.clear} aria-label={t("dexlist_remove_filter", { label: chip.name })}>
                  {chip.label}
                  <XIcon aria-hidden="true" className="h-3.5 w-3.5 text-pk-surface-400" />
                </FilterChip>
              ))}
              {chips.length > 1 && (
                <Button variant="ghost" size="sm" onClick={clearAll} className="ml-1 underline-offset-4 hover:underline">
                  {t("dexlist_filters_clear")}
                </Button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div aria-busy="true" aria-label={t("dexlist_loading")} className={GRID}>
            {Array.from({ length: 24 }, (_, i) => (
              <div key={i} className="dex-skel h-[9.5rem]" style={{ animationDelay: `${(i % 12) * 50}ms` }} />
            ))}
          </div>
        ) : visible.length > 0 ? (
          <ul
            className={`${unit === "forms" ? FORM_GRID : GRID} m-0 list-none p-0`}
            onClickCapture={() => {
              const el = scrollRef.current
              if (el) sessionStorage.setItem(`${SCROLL_KEY}:${window.location.search}`, String(el.scrollTop))
            }}
          >
            {visible.map((e) => (unit === "forms" ? <FormTile key={e.key} e={e} /> : <SpeciesTile key={e.key} e={e} />))}
          </ul>
        ) : (
          <EmptyState
            title={onlyFavorites && favorites.length === 0 ? t("dexlist_favorites_empty") : t("dexlist_no_results")}
            hint={onlyFavorites && favorites.length === 0 ? t("dexlist_favorites_empty_hint") : t("dexlist_no_results_hint")}
            action={
              chips.length > 0 || show !== "all" || d.move || d.ability ? (
                <Button variant="neutral" onClick={clearAll}>
                  <XIcon className="h-4 w-4" />
                  {t("dexlist_filters_clear")}
                </Button>
              ) : null
            }
          />
        )}
      </ScreenShell>
    </div>
  )
}

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))]"
const FORM_GRID = "grid grid-cols-[repeat(auto-fill,minmax(5.75rem,1fr))] gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]"

/**
 * "All regions" plus one tab per region, each with the player's share caught (species or forms,
 * following the unit). Arrow keys, Home and End move along the tabs.
 */
function RegionTabs({
  breakdown,
  catalogue,
  gen,
  unit,
  onGen,
  signedOut,
}: {
  breakdown: DexBreakdown | null
  catalogue: Pokemon[]
  gen: number | null
  unit: Unit
  onGen: (gen: number | null) => void
  signedOut: boolean
}) {
  const t = useTranslations("pokedex")
  const ref = useRef<HTMLDivElement>(null)
  const gens = useMemo(() => {
    if (breakdown) return breakdown.gens.map((g) => g.gen)
    return [...new Set(catalogue.map((p) => Number(p.generation)).filter((g) => g > 0))].sort((a, b) => a - b)
  }, [breakdown, catalogue])
  const share = (g: number | null) => {
    if (!breakdown || signedOut) return null
    if (g === null) return unit === "forms" ? pct(breakdown.forms.caught, breakdown.forms.total) : pct(breakdown.species.caught, breakdown.species.total)
    const s = breakdown.gens.find((x) => x.gen === g)
    if (!s) return null
    return unit === "forms" ? pct(s.forms.caught, s.forms.total) : pct(s.caught, s.total)
  }
  const tabs: (number | null)[] = [null, ...gens]

  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.indexOf(gen)
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    const jump = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null
    if (!step && jump === null) return
    e.preventDefault()
    const next = tabs[jump ?? (i + step + tabs.length) % tabs.length]
    onGen(next)
    ref.current?.querySelector<HTMLButtonElement>(`#dex-tab-${next ?? "all"}`)?.focus()
  }

  return (
    <ScrollStrip
      scrollerRef={(el) => {
        ref.current = el as HTMLDivElement | null
      }}
      role="tablist"
      aria-label={t("index.regionsAria")}
      onKeyDown={onKeyDown}
      className="flex gap-1 overflow-x-auto px-1 pb-px scrollbar-none"
    >
      {tabs.map((g) => {
        const selected = g === gen
        const value = share(g)
        const label = g === null ? t("index.allRegions") : (regionName(t, g) ?? generationLabel(t, g))
        return (
          <button
            key={g ?? "all"}
            id={`dex-tab-${g ?? "all"}`}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onGen(g)}
            className="dex-vtab dex-focus"
            data-done={value === 100 || undefined}
          >
            <span className="whitespace-nowrap text-[0.8125rem] font-semibold">{label}</span>
            <span className="font-pk-mono text-[0.75rem] tabular-nums">{value === null ? " " : `${value}%`}</span>
            <span className="dex-vtab-meter" aria-hidden="true">
              <span style={{ width: `${value ?? 0}%` }} />
            </span>
          </button>
        )
      })}
    </ScrollStrip>
  )
}

/**
 * The device screen under the tabs: the scope (all regions, one region, or one type) with its
 * emblem, and two meters — species and forms — so the living dex always counts both.
 */
function Progress({
  breakdown,
  gen,
  type,
  tally,
  unit,
  pool,
  signedOut,
  failed,
}: {
  breakdown: DexBreakdown | null
  gen: number | null
  type: string | null
  tally: { caught: number; seen: number; total: number }
  unit: Unit
  pool: Pokemon[]
  signedOut: boolean
  failed: boolean
}) {
  const t = useTranslations("pokedex")
  const region = gen === null ? t("index.allRegions") : (regionName(t, gen) ?? generationLabel(t, gen))
  const title = type ? t(TYPE_LABEL_KEYS[type] ?? type) : region
  const kicker = type ? region : gen === null ? t("index.nationalKicker") : gen === TERAS_GENERATION ? null : generationLabel(t, gen)
  // A region's emblem is its three starters: the 1st, 4th and 7th species.
  const emblem = gen === null ? [25, 133, 6] : [pool[0], pool[3], pool[6]].filter(Boolean).map((p) => p.dex)

  // Both counts follow the current scope; the one not shown in the grid is computed here.
  const other = useMemo(() => {
    if (!breakdown) return null
    let total = 0
    let caught = 0
    for (const p of pool) {
      if (unit === "species") {
        for (const form of collectibleForms(p)) {
          if (type && !formTypes(p, form).includes(type)) continue
          total++
          if (hasForm(breakdown.caughtForms, p, form)) caught++
        }
      } else {
        if (type && !formTypes(p).includes(type)) continue
        total++
        if (breakdown.caughtDex.has(p.dex)) caught++
      }
    }
    return { total, caught }
  }, [breakdown, pool, unit, type])

  const species = unit === "species" ? tally : other
  const forms = unit === "forms" ? tally : other

  return (
    <div className="dex-readout">
      <div className="dex-readout-art" aria-hidden="true">
        {type ? (
          <span className="grid h-16 w-16 place-items-center rounded-full text-white" style={{ background: TYPE_COLORS[type] ?? "#9fa19f" }}>
            <TypeGlyph type={type} size={34} />
          </span>
        ) : (
          <span className="flex items-end -space-x-3">
            {emblem.map((dex, i) => (
              <PokemonSprite key={dex} id={dex} form="base" palette="none" width={i === 1 ? 72 : 56} height={i === 1 ? 72 : 56} hide={true} />
            ))}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center md:gap-10">
        <div className="flex min-w-0 flex-col gap-0.5 md:w-[16rem] md:shrink-0">
          {kicker && <span className="text-xs text-pk-surface-400">{kicker}</span>}
          <h2 className="m-0 truncate font-pk-display text-[1.75rem] font-bold leading-none tracking-tight text-pk-surface-50">{title}</h2>
        </div>
        {signedOut || failed ? (
          <p className="m-0 text-xs text-pk-surface-400">{signedOut ? t("sidebar.progressSignedOut") : t("sidebar.progressUnavailable")}</p>
        ) : breakdown && species && forms ? (
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-8">
            <Meter label={t("index.unitSpecies")} caught={species.caught} total={species.total} active={unit === "species"} />
            <Meter label={t("index.unitForms")} caught={forms.caught} total={forms.total} active={unit === "forms"} />
          </div>
        ) : (
          <div className="dex-skel h-4 w-48" aria-hidden="true" />
        )}
      </div>
    </div>
  )
}

function Meter({ label, caught, total, active }: { label: string; caught: number; total: number; active: boolean }) {
  const t = useTranslations("pokedex")
  return (
    <div className="flex min-w-0 flex-col gap-1.5" data-active={active}>
      <div className="flex items-baseline justify-between gap-3">
        <span className={`text-xs font-semibold ${active ? "text-pk-surface-50" : "text-pk-surface-300"}`}>{label}</span>
        <span className="text-xs text-pk-surface-300">
          {t.rich("index.meter", {
            caught,
            total,
            pct: pct(caught, total),
            b: (chunks) => <b className="font-pk-mono font-bold tabular-nums text-pk-surface-50">{chunks}</b>,
          })}
        </span>
      </div>
      <span className="dex-meter" aria-hidden="true">
        <span className="dex-meter-caught" style={{ width: `${pct(caught, total)}%` }} />
      </span>
    </div>
  )
}

function SpeciesTile({ e }: { e: Entry }) {
  const t = useTranslations("pokedex")
  const seen = e.status !== "unseen"
  const formPath = e.form === "base" ? "" : `/${encodeURIComponent(e.form)}`
  return (
    <li>
      <Link
        href={`/smartrotom/pokedex/entrada/${e.p.dex}${formPath}`}
        className={`group relative flex h-full flex-col items-center rounded-lg px-2 pb-2.5 pt-2 transition-colors hover:bg-white/[0.05] ${
          seen ? "bg-white/[0.025]" : "bg-white/[0.012]"
        }`}
      >
        <span className="flex w-full items-center justify-between">
          <span className="font-pk-mono text-[0.75rem] tabular-nums text-pk-surface-400">#{dexNo(e.p.dex)}</span>
          <StatusMark status={e.status} shiny={e.shiny} label={t(STATUS_META[e.status === "unseen" ? "unknown" : e.status].labelKey)} shinyLabel={t(STATUS_META.shiny.labelKey)} />
        </span>
        <PokemonSprite
          id={e.p.dex}
          form="base"
          palette="none"
          width={72}
          height={72}
          forceBlack={!seen}
        />
        <span className={`mt-1 w-full truncate text-center text-[0.8125rem] font-medium ${seen ? "text-pk-surface-50" : "text-pk-surface-500"}`}>{e.label}</span>
        <span className="mt-1.5 flex h-5 items-center">{seen && <TypeChips types={formTypes(e.p)} size="sm" showLabel={false} />}</span>
      </Link>
    </li>
  )
}

/** One collectible form. Caught in full colour, seen dimmed, unseen as a silhouette. */
function FormTile({ e }: { e: Entry }) {
  const t = useTranslations("pokedex")
  const unseen = e.status === "unseen"
  const status = t(STATUS_META[e.status === "unseen" ? "unknown" : e.status].labelKey)
  return (
    <li>
      <Link
        href={`/smartrotom/pokedex/entrada/${e.p.dex}/${e.form}`}
        className="dex-cell dex-focus h-full !aspect-auto flex-col gap-0.5 px-1.5 pb-2 pt-1.5"
        data-status={e.status}
        aria-label={t("home.dex.cellAria", { number: dexNo(e.p.dex), name: e.label, status })}
        title={unseen ? `#${dexNo(e.p.dex)}` : `#${dexNo(e.p.dex)} ${e.label}`}
      >
        <span className="flex w-full items-center justify-between">
          <span className="font-pk-mono text-[0.75rem] tabular-nums text-pk-surface-400">#{dexNo(e.p.dex)}</span>
          {e.shiny && e.status === "caught" && (
            <>
              {/* unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, labelled) */}
              <SparklesIcon className="h-3 w-3 text-pk-shiny" aria-hidden="true" />
              <span className="sr-only">{t(STATUS_META.shiny.labelKey)}</span>
            </>
          )}
        </span>
        <PokemonSprite id={e.p.dex} form={e.form} palette="none" width={56} height={56} forceBlack={unseen} className="dex-cell-sprite" />
        <span className={`w-full truncate text-center text-[0.75rem] leading-tight ${unseen ? "text-pk-surface-400" : "text-pk-surface-100"}`}>{e.label}</span>
      </Link>
    </li>
  )
}

/** Caught = filled ball in the caught colour; seen = outline ball; unseen = nothing. Labelled for SR. */
function StatusMark({ status, shiny, label, shinyLabel }: { status: CellStatus; shiny: boolean; label: string; shinyLabel: string }) {
  if (status === "unseen") return <span className="sr-only">{label}</span>
  const color = status === "caught" ? STATUS_META.caught.fg : STATUS_META.seen.fg
  return (
    <span className="flex items-center gap-1">
      {shiny && status === "caught" && (
        <>
          {/* unslop-anything-ignore sparkle-icon (Pokédex chart: the shiny mark, labelled) */}
          <SparklesIcon className="h-3 w-3 text-pk-shiny" aria-hidden="true" />
          <span className="sr-only">{shinyLabel}</span>
        </>
      )}
      <span role="img" aria-label={label} title={label} className="grid h-4 w-4 place-items-center" style={{ color } as CSSProperties}>
        <PokeballIcon size={14} />
      </span>
    </span>
  )
}

function EmptyState({ title, hint, action }: { title: string; hint: string; action: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1 border-y border-white/[0.06] py-6">
      <p className="m-0 text-[0.9375rem] font-medium text-pk-surface-100">{title}</p>
      <p className="m-0 text-[0.8125rem] text-pk-surface-400">{hint}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

// ---- Aprende / Habilidad filters (RF-40, RF-41) ---------------------------------------------------

type Translate = ReturnType<typeof useTranslations>

const moveLabel = (t: Translate, name: string) => {
  const key = getMoveTranslationKey(name)
  return t.has(key) ? t(key) : name
}
const abilityLabel = (t: Translate, name: string) => {
  const key = `ability_${name.replace(/\s+/g, "")}`
  return t.has(key) ? t(key) : name
}

function searchOptions(options: { key: string; title: string }[], query: string) {
  const term = query.toLowerCase()
  return options
    .filter((o) => o.title.toLowerCase().includes(term) || o.key.toLowerCase().includes(term))
    .sort((a, b) => Number(b.title.toLowerCase().startsWith(term)) - Number(a.title.toLowerCase().startsWith(term)))
    .slice(0, 8)
}

const COMBO_LIST = "absolute top-full z-30 mt-1 min-w-[12rem] rounded-lg border border-pk-ln-2 bg-pk-gr-2 p-1 shadow-[0_8px_24px_rgba(0,0,0,.5)]"

/** The two comboboxes. A chosen value is stored by its name; a name the loaded list does not know is dropped. */
function LearnCombos({ d, size, wrapperClassName }: { d: DexList; size: "sm" | "md"; wrapperClassName: string }) {
  const { t, move, setMove, ability, setAbility, moveInput, abilityInput } = d
  const { moves, error: movesError, refetch: refetchMoves } = d.movesList
  const { abilities, error: abilitiesError, refetch: refetchAbilities } = d.abilitiesList

  const moveOptions = useMemo(() => (moves ?? []).map((m) => ({ key: m.name, title: moveLabel(t, m.name) })), [moves, t])
  const abilityOptions = useMemo(() => (abilities ?? []).map((a) => ({ key: a.name, title: abilityLabel(t, a.name) })), [abilities, t])
  const searchMoves = useCallback((query: string) => searchOptions(moveOptions, query), [moveOptions])
  const searchAbilities = useCallback((query: string) => searchOptions(abilityOptions, query), [abilityOptions])

  // A value from the URL that the loaded list does not know is ignored (a different spelling is mended).
  useEffect(() => {
    if (!move || !moves) return
    const known = moves.find((m) => m.name.toLowerCase() === move.toLowerCase())
    if (!known) setMove(null)
    else if (known.name !== move) setMove(known.name)
  }, [moves, move, setMove])
  useEffect(() => {
    if (!ability || !abilities) return
    const known = abilities.find((a) => a.name.toLowerCase() === ability.toLowerCase())
    if (!known) setAbility(null)
    else if (known.name !== ability) setAbility(known.name)
  }, [abilities, ability, setAbility])

  return (
    <>
      <div className={`relative ${wrapperClassName}`}>
        <DexCombobox
          label={t("learn.moveLabel")}
          placeholder={t("learn.movePlaceholder")}
          size={size}
          search={searchMoves}
          getKey={(o) => o.key}
          renderOption={(o) => <span className="flex-1 text-sm text-pk-tx-1">{o.title}</span>}
          onSelect={(o) => setMove(o.key)}
          status={movesError ? "error" : moves ? "ready" : "loading"}
          onRetry={() => void refetchMoves()}
          loadingText={t("learn.moveLoading")}
          emptyText={t("learn.moveEmpty")}
          errorText={t("learn.moveListError")}
          retryLabel={t("dexlist_retry")}
          minChars={1}
          clearOnSelect
          listClassName={`${COMBO_LIST} left-0`}
          listMaxHeight="14rem"
          inputRef={(node) => {
            moveInput.current = node
          }}
        />
      </div>
      <div className={`relative ${wrapperClassName}`}>
        <DexCombobox
          label={t("learn.abilityLabel")}
          placeholder={t("learn.abilityPlaceholder")}
          size={size}
          search={searchAbilities}
          getKey={(o) => o.key}
          renderOption={(o) => <span className="flex-1 text-sm text-pk-tx-1">{o.title}</span>}
          onSelect={(o) => setAbility(o.key)}
          status={abilitiesError ? "error" : abilities ? "ready" : "loading"}
          onRetry={() => void refetchAbilities()}
          loadingText={t("learn.abilityLoading")}
          emptyText={t("learn.abilityEmpty")}
          errorText={t("learn.abilityListError")}
          retryLabel={t("dexlist_retry")}
          minChars={1}
          clearOnSelect
          listClassName={`${COMBO_LIST} right-0`}
          listMaxHeight="14rem"
          inputRef={(node) => {
            abilityInput.current = node
          }}
        />
      </div>
    </>
  )
}

/** What the count line says about the move and ability filters: searching, failed (with a retry), or the count. */
function learnSummary(d: DexList, wide: boolean): { state: "none" | "loading" | "error" | "unknown" | "ready"; text: string; retry?: () => void } {
  const { t, move, ability, moveLearn, abilityLearn, visible, noData } = d
  const moveName = move ? moveLabel(t, move) : ""
  const abilityName = ability ? abilityLabel(t, ability) : ""
  if (!move && !ability) return { state: "none", text: "" }
  // The list that validates the name failed: say so, with a retry, instead of waiting for it forever.
  if (move && d.movesList.error && !d.movesList.moves) return { state: "error", text: t("learn.moveListError"), retry: () => void d.movesList.refetch() }
  if (ability && d.abilitiesList.error && !d.abilitiesList.abilities) return { state: "error", text: t("learn.abilityListError"), retry: () => void d.abilitiesList.refetch() }
  // The API answered 404 for a name the list had: said as unknown, with no retry (the chip beside it takes the filter off).
  if (move && moveLearn.status === "unknown") return { state: "unknown", text: t("learn.unknownMove", { name: moveName }) }
  if (ability && abilityLearn.status === "unknown") return { state: "unknown", text: t("learn.unknownAbility", { name: abilityName }) }
  if (move && moveLearn.status === "error") return { state: "error", text: t("learn.errorMove", { name: moveName }), retry: moveLearn.retry }
  if (ability && abilityLearn.status === "error") return { state: "error", text: t("learn.errorAbility", { name: abilityName }), retry: abilityLearn.retry }
  if (move && moveLearn.status !== "ready") return { state: "loading", text: t("learn.searchingMove", { name: moveName }) }
  if (ability && abilityLearn.status !== "ready") return { state: "loading", text: t("learn.searchingAbility", { name: abilityName }) }
  const count = visible.length
  const text = move && ability ? t("learn.countBoth", { count, move: moveName, ability: abilityName }) : move ? t(wide ? "learn.countMove" : "learn.countMoveShort", { count, name: moveName }) : t("learn.countAbility", { count, name: abilityName })
  return { state: "ready", text: noData > 0 ? `${text} · ${t("learn.noData", { count: noData })}` : text }
}

/**
 * The chips of the chosen move and ability, in a row that is always there (choosing one never moves the
 * controls). With `withLine` the count line sits beside them, as on the index; the entry column prints it
 * in its own count line instead.
 */
function LearnChips({ d, withLine }: { d: DexList; withLine: boolean }) {
  const { t, move, setMove, ability, setAbility, moveInput, abilityInput } = d
  const summary = learnSummary(d, true)
  const methodsId = useId()
  // The row takes its height only while a filter is on; adding the first chip may grow it (the player's own action on it).
  return (
    <div role="group" aria-label={t("learn.filtersLabel")} className={`flex flex-wrap items-center gap-1.5 ${move || ability ? "min-h-8" : ""}`}>
      {move && (
        <FilterChip
          aria-describedby={methodsId}
          aria-label={t("learn.remove", { name: moveLabel(t, move) })}
          onClick={() => {
            setMove(null)
            moveInput.current?.focus()
          }}
        >
          {t("learn.chipMove", { name: moveLabel(t, move) })}
          <XIcon aria-hidden="true" className="h-3.5 w-3.5 text-pk-surface-400" />
          <span id={methodsId} className="sr-only">{t("learn.methods")}</span>
        </FilterChip>
      )}
      {ability && (
        <FilterChip
          aria-label={t("learn.remove", { name: abilityLabel(t, ability) })}
          onClick={() => {
            setAbility(null)
            abilityInput.current?.focus()
          }}
        >
          {t("learn.chipAbility", { name: abilityLabel(t, ability) })}
          <XIcon aria-hidden="true" className="h-3.5 w-3.5 text-pk-surface-400" />
        </FilterChip>
      )}
      {withLine && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-pk-surface-300">
          {summary.text}
          {summary.retry && (
            <Button variant="ghost" size="sm" onClick={summary.retry}>
              {t("dexlist_retry")}
            </Button>
          )}
        </p>
      )}
    </div>
  )
}

// ---- The entry's list column and rail ------------------------------------------------------------

const entryHref = (e: Entry, unit: Unit) =>
  unit === "forms" ? `/smartrotom/pokedex/entrada/${e.p.dex}/${encodeURIComponent(e.form)}` : `/smartrotom/pokedex/entrada/${e.p.dex}${e.form === "base" ? "" : `/${encodeURIComponent(e.form)}`}`

type DexList = ReturnType<typeof useDexList>

/** Capture state by shape, never by colour alone: caught filled, seen ring, unseen dashed ring. */
function StateDot({ status }: { status: CellStatus }) {
  return (
    <span
      aria-hidden="true"
      className={`h-2.5 w-2.5 flex-none rounded-full ${
        status === "caught" ? "bg-pk-tx-1" : status === "seen" ? "border-2 border-[#f5c451]" : "border border-dashed border-[#6a7f91]"
      }`}
    />
  )
}

function ListRows({ d, current, rail, onNavigate }: { d: DexList; current: { dex: number; form: string }; rail: boolean; onNavigate?: () => void }) {
  const { t, visible, unit, favoriteDex, favoriteKeys, loading } = d
  const list = useRef<HTMLUListElement | null>(null)
  const isCurrent = (e: Entry) => e.p.dex === current.dex && (unit === "species" || e.form === current.form)
  const anchor = visible.find(isCurrent) ?? visible[0]

  // Bring the current entry into view inside the list only (never the page).
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>("[aria-current]")
    const box = list.current?.parentElement
    if (!el || !box) return
    const top = el.offsetTop
    if (top < box.scrollTop || top + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2 + el.offsetHeight / 2
  }, [current.dex, current.form, loading, unit])

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"]
    if (e.ctrlKey || e.metaKey || e.altKey || !keys.includes(e.key)) return
    const links = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>("a")]
    const i = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (i < 0) return
    e.preventDefault()
    const next = e.key === "Home" ? 0 : e.key === "End" ? links.length - 1 : Math.max(0, Math.min(links.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))
    links[next]?.focus()
  }

  if (loading) {
    return (
      <ul aria-busy="true" aria-label={t("dexlist_loading")} className="m-0 list-none p-0">
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i} className={`pk-sk mx-3 my-1 ${rail ? "h-[44px]" : "h-[30px]"}`} />
        ))}
      </ul>
    )
  }

  return (
    <ul ref={list} onKeyDown={onKeyDown} className="relative m-0 list-none p-0">
      {visible.map((e) => {
        const on = isCurrent(e)
        const seen = e.status !== "unseen"
        const followed = unit === "species" ? favoriteDex.has(e.p.dex) : favoriteKeys.has(`${e.p.dex}:${e.form}`)
        return (
          <li key={e.key} className="[contain-intrinsic-size:auto_38px] [content-visibility:auto]">
            <Link
              href={entryHref(e, unit)}
              onClick={onNavigate}
              aria-current={on ? "page" : undefined}
              tabIndex={e === anchor ? 0 : -1}
              className={`relative flex items-center text-pk-tx-1 hover:bg-pk-gr-2 ${
                rail ? "h-[52px] flex-col justify-center gap-0.5 px-1" : "h-[38px] gap-2 px-3"
              } ${on ? "bg-pk-gr-3 shadow-[inset_3px_0_0_rgb(var(--pk-p-400))]" : ""}`}
            >
              {rail ? (
                <>
                  <span className="flex items-center gap-1">
                    <StateDot status={e.status} />
                    <span className="font-pk-mono text-[12px] leading-none tabular-nums text-pk-tx-2">{dexNo(e.p.dex)}</span>
                  </span>
                  <PokemonSprite id={e.p.dex} form={e.form} palette="none" width={32} height={32} forceBlack={!seen} />
                  <span className="sr-only">{e.label}</span>
                </>
              ) : (
                <>
                  <StateDot status={e.status} />
                  <span className="w-[34px] flex-none font-pk-mono text-[12px] tabular-nums text-pk-tx-3">{dexNo(e.p.dex)}</span>
                  <span className={`min-w-0 flex-1 truncate text-[13px] ${seen ? "font-semibold text-pk-tx-1" : "text-pk-tx-3"}`}>{e.label}</span>
                  {followed && (
                    <>
                      <FollowMark size={12} />
                      <span className="sr-only">{t("panel.following")}</span>
                    </>
                  )}
                  <span className="flex h-7 w-7 flex-none items-center justify-center">
                    <PokemonSprite id={e.p.dex} form={e.form} palette="none" width={28} height={28} forceBlack={!seen} />
                  </span>
                </>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** The kit's field recipe on a native select: the browser's own arrow and menu chrome are replaced by the same field and a chevron. */
const selectCls = `${inputClass("sm")} min-w-0 appearance-none truncate pr-7 text-[0.75rem] [color-scheme:dark]`

function SelectField({ label, children, ...rest }: { label: string } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{label}</span>
      <select {...rest} className={selectCls}>
        {children}
      </select>
      <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pk-surface-400" />
    </label>
  )
}

/** `dense`: the dialog under pk-compact. Filters and actions pack into fewer rows so the list keeps the room. */
function ListColumn({ d, current, onNavigate, dense = false }: { d: DexList; current: { dex: number; form: string }; onNavigate?: () => void; dense?: boolean }) {
  const { t, searchQuery, setSearchQuery, gen, setGen, type, setType, show, setShow, unit, setUnit, onlyFavorites, setOnlyFavorites, breakdown, catalogue, entries, visible, tally, signedOut, failed, loading, showLabel, clearAll } = d
  const router = useRouter()
  const { refetch } = usePokedexData()
  const gens = useMemo(() => {
    if (breakdown) return breakdown.gens.map((g) => g.gen)
    return [...new Set(catalogue.map((p) => Number(p.generation)).filter((g) => g > 0))].sort((a, b) => a - b)
  }, [breakdown, catalogue])
  const known = Boolean(breakdown) && !signedOut
  const total = breakdown ? (unit === "forms" ? breakdown.forms : breakdown.species) : null
  const uncaught = useMemo(() => entries.filter((e) => e.status !== "caught"), [entries])
  const go = (e: Entry) => {
    onNavigate?.()
    router.push(entryHref(e, unit))
  }
  const nextMissing = () => {
    const after = uncaught.find((e) => e.p.dex > current.dex) ?? uncaught[0]
    if (after) go(after)
  }
  const surprise = () => {
    if (uncaught.length) go(uncaught[Math.floor(Math.random() * uncaught.length)])
  }
  const noun = unit === "forms" ? t("index.formsResults") : t("index.unitSpecies").toLowerCase()
  const filtered = Boolean(searchQuery.trim()) || onlyFavorites || type !== null || show !== "all" || gen !== null || d.move !== null || d.ability !== null
  const learn = learnSummary(d, false)
  const followButton = (
    <button
      type="button"
      aria-pressed={onlyFavorites}
      title={t("dexlist_favorites_filter")}
      onClick={() => setOnlyFavorites((v) => !v)}
      className={`inline-flex h-8 flex-none items-center gap-1.5 rounded-[7px] border border-pk-ln-2 text-[12px] font-semibold ${dense ? "w-8 justify-center" : "px-2.5"} ${onlyFavorites ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-2"}`}
    >
      <FollowMark size={12} />
      <span className={dense ? "sr-only" : undefined}>{t("dexlist_favorites")}</span>
    </button>
  )
  const statusLine = (
    <p role="status" className="m-0 flex min-h-4 min-w-0 flex-1 items-center gap-2 text-[12px] leading-4 text-pk-tx-3">
      <span className="min-w-0 truncate">{loading ? "" : learn.state === "none" ? t("elist.count", { shown: visible.length, total: entries.length, noun }) : learn.text}</span>
      {learn.retry && (
        <button type="button" onClick={learn.retry} className="inline-flex h-6 flex-none items-center rounded-[7px] border border-pk-ln-3 px-2 text-[12px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3">
          {t("dexlist_retry")}
        </button>
      )}
    </p>
  )

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-pk-gr-1 text-pk-tx-1">
      <div className="flex flex-none flex-col gap-1.5 border-b border-pk-ln-1 p-3 pk-compact:p-2">
        <div className="flex gap-1.5">
          <label className="block min-w-0 flex-1">
            <span className="sr-only">{t("dexlist_search_placeholder")}</span>
            <Input size="sm" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t("dexlist_search_placeholder")} />
          </label>
          {dense && followButton}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <SelectField label={t("dexlist_filter_gen")} value={gen === null ? "" : String(gen)} onChange={(e) => setGen(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t("index.allRegions")}</option>
            {gens.map((g) => (
              <option key={g} value={g}>
                {regionName(t, g) ?? generationLabel(t, g)}
              </option>
            ))}
          </SelectField>
          <SelectField label={t("dexlist_filter_status")} value={show} onChange={(e) => setShow(e.target.value as Show)}>
            {SHOWS.map((s) => (
              <option key={s} value={s}>
                {showLabel[s]}
              </option>
            ))}
          </SelectField>
          <SelectField label={t("dexlist_filter_type")} value={type ?? ""} onChange={(e) => setType(e.target.value || null)}>
            <option value="">{t("dexlist_filter_type")}</option>
            {ALL_TYPES.map((x) => (
              <option key={x} value={x}>
                {t(TYPE_LABEL_KEYS[x] ?? x)}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="flex gap-1.5">
          <div role="radiogroup" aria-label={t("index.unitAria")} className={`flex min-w-0 overflow-hidden rounded-[7px] border border-pk-ln-2 ${dense ? "w-[10.5rem] flex-none" : "flex-1"}`}>
            {(["species", "forms"] as Unit[]).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => setUnit(u)}
                className={`h-8 min-w-0 flex-1 truncate px-2 text-[12px] font-semibold ${unit === u ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-2"}`}
              >
                {u === "species" ? t("index.unitSpecies") : t("index.unitForms")}
              </button>
            ))}
          </div>
          {!dense && followButton}
          {dense && statusLine}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <LearnCombos d={d} size="sm" wrapperClassName="min-w-0" />
        </div>
        <LearnChips d={d} withLine={false} />
        {!dense && statusLine}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" data-list-scroll="">
        {!loading && visible.length === 0 ? (
          <div className="flex flex-col items-start gap-2 p-3">
            <p className="m-0 text-[13px] text-pk-tx-2">
              {onlyFavorites && d.favorites.length === 0 ? t("dexlist_favorites_empty") : t("dexlist_no_results")}
            </p>
            {filtered && (
              <button type="button" onClick={clearAll} className="inline-flex h-8 items-center rounded-[7px] border border-pk-ln-3 px-3 text-[13px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3">
                {t("dexlist_filters_clear")}
              </button>
            )}
          </div>
        ) : (
          <ListRows d={d} current={current} rail={false} onNavigate={onNavigate} />
        )}
      </div>

      <div className="flex flex-none flex-col gap-2 border-t border-pk-ln-1 p-3 pk-compact:p-2">
        <div className="flex min-h-8 flex-col justify-center gap-1">
          {failed ? (
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-[12px] leading-4 text-pk-tx-2">{t("elist.dexError")}</span>
              <button type="button" onClick={() => void refetch()} className="inline-flex h-8 flex-none items-center rounded-[7px] border border-pk-ln-3 px-3 text-[12px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3">
                {t("dexlist_retry")}
              </button>
            </div>
          ) : (
            <>
              <p className="m-0 text-[12px] leading-4 text-pk-tx-2">
                {known && total ? t.rich("elist.total", { caught: total.caught, total: total.total, b: (c) => <b className="font-pk-mono font-bold tabular-nums text-pk-tx-1">{c}</b> }) : signedOut ? t("sidebar.progressSignedOut") : ""}
              </p>
              <span aria-hidden="true" className="block h-1 overflow-hidden rounded-full bg-pk-gr-3">
                <span className="block h-full bg-pk-primary-300" style={{ width: `${known && total ? pct(total.caught, total.total) : 0}%` }} />
              </span>
            </>
          )}
        </div>
        <div className={`grid gap-1.5 ${dense ? "grid-cols-2" : "grid-cols-1"}`}>
          <button
            type="button"
            onClick={nextMissing}
            disabled={!known || uncaught.length === 0}
            title={known ? undefined : t("elist.needsDex")}
            className="inline-flex h-8 min-w-0 items-center justify-center rounded-[7px] border border-pk-ln-3 px-2 text-[12px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 disabled:opacity-50"
          >
            <span className="truncate">{t("elist.next")}</span>
          </button>
          <button
            type="button"
            onClick={surprise}
            disabled={!known || uncaught.length === 0}
            title={!known ? t("elist.needsDex") : uncaught.length === 0 ? t("elist.allDone") : t("elist.randomTitle")}
            className="inline-flex h-8 min-w-0 items-center justify-center rounded-[7px] border border-pk-ln-3 px-2 text-[12px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 disabled:opacity-50"
          >
            <span className="truncate">{t("elist.random")}</span>
          </button>
        </div>
        <ul className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-0.5 p-0 text-[12px] leading-4 text-pk-tx-3">
          {(["caught", "seen", "unseen"] as CellStatus[]).map((s) => (
            <li key={s} className="inline-flex items-center gap-1.5">
              <StateDot status={s} />
              {t(STATUS_META[s === "unseen" ? "unknown" : s].labelKey)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * The Pokémon list beside an entry: a 264 px column, or under pk-compact a 76 px rail (state,
 * number and a small sprite) whose «Lista» button opens the whole column in a dialog. It lives in
 * the entry frame, so its filters and scroll survive moving from one entry to the next.
 */
export function EntryList({ current, compact }: { current: { dex: number; form: string }; compact: boolean }) {
  const t = useTranslations("pokedex")
  const d = useDexList({ syncUrl: false })
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement | null>(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus()
    wasOpen.current = open
  }, [open])

  if (!compact) {
    return (
      <aside aria-label={t("elist.label")} className="min-h-0 min-w-0 border-r border-pk-ln-1" data-list="column">
        <ListColumn d={d} current={current} />
      </aside>
    )
  }
  return (
    <aside aria-label={t("elist.label")} className="flex min-h-0 min-w-0 flex-col border-r border-pk-ln-1 bg-pk-gr-1" data-list="rail">
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="mx-1 my-1 inline-flex h-8 flex-none items-center justify-center gap-1 rounded-[7px] border border-pk-ln-3 px-1 text-[12px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3"
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
        {t("elist.open")}
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ListRows d={d} current={current} rail />
      </div>
      {open && (
        <ModalShell
          onClose={() => setOpen(false)}
          label={t("elist.dialogLabel")}
          scope="pk-app font-pk text-pk-tx-1"
          scrimClassName="z-[80] flex items-center justify-start bg-black/70 p-3"
          className="h-[min(560px,calc(100vh-24px))] w-[min(320px,100%)] overflow-hidden rounded-[10px] border border-pk-ln-2 shadow-[0_8px_40px_rgba(0,0,0,.6)]"
        >
          <ListColumn d={d} current={current} onNavigate={() => setOpen(false)} dense />
        </ModalShell>
      )}
    </aside>
  )
}
