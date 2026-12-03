"use client"
import { useState, useEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { SearchIcon, BookmarkIcon, X as XIcon, SparklesIcon } from "@boffmedia/ui"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid"
import { useBoffSession } from "@/services/useBoffSession"
import type { Pokemon } from "@/types/Pokemon"
import { PokemonSprite } from "../../../_components/PokemonSprite"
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

type Unit = "species" | "forms"
type Show = "all" | "caught" | "missing" | "unseen"
type CellStatus = "caught" | "seen" | "unseen"
type Entry = { key: string; p: Pokemon; form: string; status: CellStatus; shiny: boolean; label: string }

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
  }
}

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pk-primary-300"
const toolBtn = `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[0.8125rem] font-medium transition-colors ${focusRing}`
const toolIdle = "bg-white/[0.03] text-pk-surface-300 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] hover:text-pk-surface-50"
const toolOn = "bg-pk-primary-400/[0.14] text-pk-primary-200 shadow-[inset_0_0_0_1px_rgba(251,146,60,.55)]"

/**
 * The Pokémon index, which is also the living dex. Region tabs on top, the player's progress for
 * the region (species and forms) under them, then every species — or every collectible form — in
 * dex order. Signed out it is a plain catalogue. /coleccion redirects here.
 */
export default function PokemonList() {
  const t = useTranslations("pokedex")
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const [initial] = useState(() => readFilters(searchParams))
  const [searchQuery, setSearchQuery] = useState(initial.q)
  const [onlyFavorites, setOnlyFavorites] = useState(initial.fav)
  const [gen, setGen] = useState<number | null>(initial.gen)
  const [type, setType] = useState<string | null>(initial.type)
  const [show, setShow] = useState<Show>(initial.show)
  const [unit, setUnit] = useState<Unit>(initial.unit)
  const favorites = useFavorites()
  const favoriteDex = useMemo(() => new Set(favorites.map((key) => Number(key.split(":")[0]))), [favorites])
  const favoriteKeys = useMemo(() => new Set(favorites), [favorites])
  const catalogue = useCatalogue()
  const { breakdown } = useDexBreakdown()
  const { pokedexData, isLoading: dexLoading, error: dexError } = usePokedexData()
  const uuid = useRotomUuid()
  const { status: authStatus } = useBoffSession()
  const signedOut = authStatus === "unauthenticated" || (authStatus === "authenticated" && !uuid)
  const scrollRef = useRef<HTMLElement | null>(null)
  const accent = useTypeAccent(resolveAccent(type ? [type] : []))

  useEffect(() => {
    const next = new URLSearchParams(window.location.search)
    const put = (key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key))
    put("q", searchQuery.trim() || null)
    put("fav", onlyFavorites ? "1" : null)
    put("gen", gen === null ? null : String(gen))
    put("type", type)
    put("status", show === "all" ? null : show)
    put("view", unit === "forms" ? "forms" : null)
    put("filters", null) // retired ?filters=open (the old inline type panel)
    const qs = next.toString()
    const url = `${pathname ?? window.location.pathname}${qs ? `?${qs}` : ""}`
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url)
  }, [searchQuery, onlyFavorites, gen, type, show, unit, pathname])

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
  const visible = entries.filter((e) => {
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

  return (
    <div className="dex-scope dex-accent-root h-full" style={accentStyle(accent)}>
      <DexHomeStyles />
      <ScreenShell scrollRef={scrollRef}>
        <PageHead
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
            <label className="relative min-w-0 basis-full lg:basis-0 lg:flex-1">
              <span className="sr-only">{t("dexlist_search_placeholder")}</span>
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pk-surface-500" />
              <input
                type="search"
                placeholder={t("dexlist_search_placeholder")}
                className="w-full rounded-lg bg-white/[0.03] py-2.5 pl-9 pr-3 text-[0.875rem] text-pk-surface-50 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)] outline-none transition-shadow placeholder:text-pk-surface-500 focus-visible:shadow-[inset_0_0_0_1px_rgba(251,146,60,.7),0_0_0_3px_rgba(251,146,60,.15)]"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
            <div className="dex-seg" role="group" aria-label={t("index.unitAria")}>
              {(["species", "forms"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)} className="dex-focus">
                  {u === "species" ? t("index.unitSpecies") : t("index.unitForms")}
                </button>
              ))}
            </div>
            <div className="dex-seg max-w-full overflow-x-auto scrollbar-none" role="group" aria-label={t("home.dex.showAria")}>
              {SHOWS.map((s) => (
                <button key={s} type="button" aria-pressed={show === s} onClick={() => setShow(s)} className="dex-focus shrink-0">
                  {showLabel[s]}
                  {!signedOut && breakdown && <span className="dex-seg-n font-pk-mono">{showCount[s]}</span>}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={onlyFavorites}
              title={t("dexlist_favorites_filter")}
              onClick={() => setOnlyFavorites((v) => !v)}
              className={`${toolBtn} ${onlyFavorites ? toolOn : toolIdle}`}
            >
              <BookmarkIcon className="h-4 w-4" />
              <span className="max-sm:sr-only">{t("dexlist_favorites")}</span>
            </button>
            <TypeFilter
              value={type}
              onChange={setType}
              label={t("dexlist_filter_type")}
              anyLabel={t("moves_any_type")}
              align="end"
            />
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" aria-label={t("dexlist_active_filters")} role="group">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.clear}
                  aria-label={t("dexlist_remove_filter", { label: chip.name })}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md bg-white/[0.05] pl-2 pr-1.5 text-[0.78125rem] text-pk-surface-100 transition-colors hover:bg-white/[0.09] ${focusRing}`}
                >
                  {chip.label}
                  <XIcon aria-hidden="true" className="h-3.5 w-3.5 text-pk-surface-400" />
                </button>
              ))}
              {chips.length > 1 && (
                <button type="button" onClick={clearAll} className={`ml-1 rounded px-1.5 py-1 text-[0.78125rem] text-pk-surface-400 underline-offset-4 hover:text-pk-surface-50 hover:underline ${focusRing}`}>
                  {t("dexlist_filters_clear")}
                </button>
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
              chips.length > 0 || show !== "all" ? (
                <button type="button" onClick={clearAll} className={`${toolBtn} ${toolIdle}`}>
                  <XIcon className="h-4 w-4" />
                  {t("dexlist_filters_clear")}
                </button>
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
    <div ref={ref} role="tablist" aria-label={t("index.regionsAria")} onKeyDown={onKeyDown} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-px scrollbar-none">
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
            <span className="font-pk-mono text-[0.6875rem] tabular-nums opacity-70">{value === null ? " " : `${value}%`}</span>
            <span className="dex-vtab-meter" aria-hidden="true">
              <span style={{ width: `${value ?? 0}%` }} />
            </span>
          </button>
        )
      })}
    </div>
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
        className={`group relative flex h-full flex-col items-center rounded-lg px-2 pb-2.5 pt-2 transition-colors hover:bg-white/[0.05] ${focusRing} ${
          seen ? "bg-white/[0.025]" : "bg-white/[0.012]"
        }`}
      >
        <span className="flex w-full items-center justify-between">
          <span className="font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-500">#{dexNo(e.p.dex)}</span>
          <StatusMark status={e.status} shiny={e.shiny} label={t(STATUS_META[e.status === "unseen" ? "unknown" : e.status].labelKey)} />
        </span>
        <PokemonSprite
          id={e.p.dex}
          form="base"
          palette="none"
          width={72}
          height={72}
          forceBlack={!seen}
          className="transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none"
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
          <span className="font-pk-mono text-[0.625rem] tabular-nums text-pk-surface-500">#{dexNo(e.p.dex)}</span>
          {e.shiny && e.status === "caught" && <SparklesIcon className="h-3 w-3 text-[#f0abfc]" aria-hidden="true" />}
        </span>
        <PokemonSprite id={e.p.dex} form={e.form} palette="none" width={56} height={56} forceBlack={unseen} className="dex-cell-sprite" />
        <span className={`w-full truncate text-center text-[0.6875rem] leading-tight ${unseen ? "text-pk-surface-500" : "text-pk-surface-100"}`}>{e.label}</span>
      </Link>
    </li>
  )
}

/** Caught = filled ball in the caught colour; seen = outline ball; unseen = nothing. Labelled for SR. */
function StatusMark({ status, shiny, label }: { status: CellStatus; shiny: boolean; label: string }) {
  if (status === "unseen") return <span className="sr-only">{label}</span>
  const color = status === "caught" ? STATUS_META.caught.fg : STATUS_META.seen.fg
  return (
    <span className="flex items-center gap-1">
      {shiny && status === "caught" && <SparklesIcon className="h-3 w-3 text-[#f0abfc]" aria-hidden="true" />}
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
