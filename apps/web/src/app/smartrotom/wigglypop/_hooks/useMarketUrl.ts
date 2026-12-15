"use client"

import { useCallback, useMemo } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type { ListingQuery } from "@/services/api/smartrotom/wigglypopService"
import type { WpFormat, WpRarity } from "../_types/market.types"
import { PRICE_CAP } from "../_stores/filterStore"
import { ALL_TYPES } from "../_utils/typeColors"

/**
 * The market's whole view state lives in the URL, so a view is shareable, a notification
 * can deep-link into it, and Back closes the listing panel.
 *
 *   anuncio     id of the listing open in the side panel
 *   tipo        pokemon | objeto | lote  (absent = Todo)
 *   q           search text
 *   formats     fixed,auction,offer,trade   (comma list)
 *   rarities    comun,raro,epico,legendario (comma list)
 *   types       lowercase English type keys (comma list, the 18 of `ALL_TYPES`)
 *   shiny legendary perfect   "1"
 *   min max     price bounds in ₽ (max at the rail's cap means "no ceiling" and is dropped)
 *   sort        relevance | price-asc | price-desc | iv | recent | ending
 *   page        1-based
 *   vista       lista (absent = grid)
 *   cesta       "1" = the Cesta slide-over is open (SL3)
 *
 * Defaults are never written: `/smartrotom/wigglypop` with no query is the default view.
 * Filters go through `router.replace` (typing must not fill the history); opening the
 * panel goes through `router.push`, so the browser's Back button closes it.
 */

export const MARKET_PATH = "/smartrotom/wigglypop"
/** Page size sent as `limit`; the pager reads `total` against it. */
export const PAGE_SIZE = 24

export type WpSort = "relevance" | "price-asc" | "price-desc" | "iv" | "recent" | "ending"
export type WpKindTab = "todo" | "pokemon" | "objeto" | "lote"
export type WpView = "grid" | "list"

const SORTS: readonly WpSort[] = ["relevance", "price-asc", "price-desc", "iv", "recent", "ending"]
const FORMATS: readonly WpFormat[] = ["fixed", "auction", "offer", "trade"]
const RARITIES: readonly WpRarity[] = ["comun", "raro", "epico", "legendario"]
const KIND_BY_TAB: Record<WpKindTab, string | undefined> = {
  todo: undefined,
  pokemon: "mon",
  objeto: "item",
  lote: "bundle",
}

/** Everything the URL carries except the panel and the Cesta. */
export interface MarketFilters {
  tipo: WpKindTab
  q: string
  formats: WpFormat[]
  rarities: WpRarity[]
  types: string[]
  shiny: boolean
  legendary: boolean
  perfect: boolean
  /** ₽; `null` = no bound. */
  min: number | null
  max: number | null
  sort: WpSort
  page: number
  vista: WpView
}

export interface MarketUrlState extends MarketFilters {
  /** Listing id open in the side panel, or `null`. */
  anuncio: number | null
  cesta: boolean
}

export const DEFAULT_FILTERS: MarketFilters = {
  tipo: "todo",
  q: "",
  formats: [],
  rarities: [],
  types: [],
  shiny: false,
  legendary: false,
  perfect: false,
  min: null,
  max: null,
  sort: "relevance",
  page: 1,
  vista: "grid",
}

type Params = Pick<URLSearchParams, "get">

const list = <T extends string>(raw: string | null, allowed: readonly T[]): T[] =>
  raw
    ? Array.from(new Set(raw.split(",").map((x) => x.trim()).filter((x): x is T => (allowed as readonly string[]).includes(x))))
    : []

const int = (raw: string | null): number | null => {
  if (raw === null || raw === "") return null
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n < 1e9 ? n : null
}

/** URL params -> state. Anything unknown or malformed falls back to its default. */
export function parseMarketParams(sp: Params): MarketUrlState {
  const tipo = sp.get("tipo")
  const sort = sp.get("sort")
  const page = int(sp.get("page"))
  const anuncio = int(sp.get("anuncio"))
  return {
    tipo: tipo === "pokemon" || tipo === "objeto" || tipo === "lote" ? tipo : "todo",
    q: (sp.get("q") ?? "").slice(0, 80),
    formats: list(sp.get("formats"), FORMATS),
    rarities: list(sp.get("rarities"), RARITIES),
    types: list(sp.get("types"), ALL_TYPES),
    shiny: sp.get("shiny") === "1",
    legendary: sp.get("legendary") === "1",
    perfect: sp.get("perfect") === "1",
    min: int(sp.get("min")),
    max: int(sp.get("max")),
    sort: sort && (SORTS as readonly string[]).includes(sort) ? (sort as WpSort) : "relevance",
    page: page && page > 0 ? page : 1,
    vista: sp.get("vista") === "lista" ? "list" : "grid",
    anuncio: anuncio && anuncio > 0 ? anuncio : null,
    cesta: sp.get("cesta") === "1",
  }
}

/** State -> query string (no leading `?`), writing only what differs from the defaults. */
export function buildMarketSearch(state: Partial<MarketUrlState>): string {
  const s = { ...DEFAULT_FILTERS, anuncio: null, cesta: false, ...state }
  const sp = new URLSearchParams()
  if (s.anuncio) sp.set("anuncio", String(s.anuncio))
  if (s.tipo !== "todo") sp.set("tipo", s.tipo)
  if (s.q.trim()) sp.set("q", s.q.trim())
  if (s.formats.length) sp.set("formats", s.formats.join(","))
  if (s.rarities.length) sp.set("rarities", s.rarities.join(","))
  if (s.types.length) sp.set("types", s.types.join(","))
  if (s.shiny) sp.set("shiny", "1")
  if (s.legendary) sp.set("legendary", "1")
  if (s.perfect) sp.set("perfect", "1")
  if (s.min !== null && s.min > 0) sp.set("min", String(s.min))
  if (s.max !== null && s.max < PRICE_CAP) sp.set("max", String(s.max))
  if (s.sort !== "relevance") sp.set("sort", s.sort)
  if (s.page > 1) sp.set("page", String(s.page))
  if (s.vista === "list") sp.set("vista", "lista")
  if (s.cesta) sp.set("cesta", "1")
  return sp.toString()
}

/** A link into the market with `patch` applied over the defaults (for `<Link href>`s and redirects). */
export function marketHref(patch: Partial<MarketUrlState> = {}): string {
  const qs = buildMarketSearch(patch)
  return qs ? `${MARKET_PATH}?${qs}` : MARKET_PATH
}

/**
 * State -> the server query for `useListings`. Every filter is applied server-side.
 *
 * The one exception is a MULTI-format selection: the API's `format` param takes a single
 * value, so with two or three formats ticked it is omitted and the Feed narrows the page
 * on `state.formats` itself.
 */
export function toListingQuery(state: MarketFilters): ListingQuery {
  return {
    kind: KIND_BY_TAB[state.tipo],
    search: state.q.trim() || undefined,
    format: state.formats.length === 1 ? state.formats[0] : undefined,
    rarities: state.rarities.length ? state.rarities : undefined,
    types: state.types.length ? state.types : undefined,
    shinyOnly: state.shiny || undefined,
    legendaryOnly: state.legendary || undefined,
    perfectOnly: state.perfect || undefined,
    priceMin: state.min && state.min > 0 ? state.min : undefined,
    priceMax: state.max !== null && state.max < PRICE_CAP ? state.max : undefined,
    sort: state.sort,
    page: state.page,
    limit: PAGE_SIZE,
  }
}

/** How many filters are active (what «Limpiar» would undo); search counts, sort/view/page do not. */
export function activeFilterCount(state: MarketFilters): number {
  return (
    (state.q.trim() ? 1 : 0) +
    state.formats.length +
    state.rarities.length +
    state.types.length +
    (state.shiny ? 1 : 0) +
    (state.legendary ? 1 : 0) +
    (state.perfect ? 1 : 0) +
    (state.min && state.min > 0 ? 1 : 0) +
    (state.max !== null && state.max < PRICE_CAP ? 1 : 0)
  )
}

/** True once the panel was opened by an in-app `push`, so Close can step Back instead of stacking entries. */
let panelOpenedByPush = false

export function useMarketUrl() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // `searchParams` is a stable object per navigation; its string is the cheap memo key.
  const search = searchParams.toString()
  const state = useMemo(() => parseMarketParams(new URLSearchParams(search)), [search])
  const query = useMemo(() => toListingQuery(state), [state])
  const activeCount = useMemo(() => activeFilterCount(state), [state])

  /** Apply `patch` to the filters (replace). Changing any filter resets to page 1 unless `page` is in the patch. */
  const setFilters = useCallback(
    (patch: Partial<MarketFilters>) => {
      const next: MarketUrlState = {
        ...state,
        ...patch,
        page: "page" in patch ? (patch.page ?? 1) : 1,
      }
      router.replace(`${MARKET_PATH}${buildMarketSearch(next) ? `?${buildMarketSearch(next)}` : ""}`, {
        scroll: false,
      })
    },
    [router, state],
  )

  const clearFilters = useCallback(() => {
    // Sort, view and kind tab are view choices, not filters: «Limpiar» keeps them.
    setFilters({
      q: "",
      formats: [],
      rarities: [],
      types: [],
      shiny: false,
      legendary: false,
      perfect: false,
      min: null,
      max: null,
    })
  }, [setFilters])

  /** Open the listing panel (push: Back closes it). */
  const openListing = useCallback(
    (id: number) => {
      panelOpenedByPush = true
      router.push(marketHref({ ...state, anuncio: id }), { scroll: false })
    },
    [router, state],
  )

  /** Close the panel: step Back when we pushed it, else replace the URL without `anuncio`. */
  const closeListing = useCallback(() => {
    if (panelOpenedByPush) {
      panelOpenedByPush = false
      router.back()
      return
    }
    router.replace(marketHref({ ...state, anuncio: null }), { scroll: false })
  }, [router, state])

  const setCesta = useCallback(
    (open: boolean) => {
      router.replace(marketHref({ ...state, cesta: open }), { scroll: false })
    },
    [router, state],
  )

  /** Search from anywhere (the top bar): lands on the market with `q` set, replace so typing stays out of history. */
  const search_ = useCallback(
    (q: string) => {
      const onMarket = pathname === MARKET_PATH
      const base = onMarket ? state : { ...DEFAULT_FILTERS, anuncio: null, cesta: false }
      router.replace(marketHref({ ...base, q, page: 1 }), { scroll: false })
    },
    [pathname, router, state],
  )

  return {
    state,
    query,
    activeCount,
    setFilters,
    clearFilters,
    openListing,
    closeListing,
    setCesta,
    setSearch: search_,
  }
}
