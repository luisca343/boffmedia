import { PRICE_CAP } from "../_stores/filterStore"
import {
  DEFAULT_FILTERS,
  marketHref,
  parseMarketParams,
  type MarketFilters,
  type WpKindTab,
} from "../_hooks/useMarketUrl"
import type { WpFormat, WpRarity } from "../_types/market.types"

/**
 * «Lo busco»: a saved search is the Mercado's filter set stored on the server. This module
 * is the one place that converts between the URL state (`MarketFilters`) and the stored
 * `criteria`, both ways.
 *
 * What is stored: search, kind, formats, rarities, types, the three flags and `priceMax`.
 * NOT stored: `min` (the spec lists only a ceiling), sort, page and view, which are view
 * choices. Empty values are omitted, so `{}` means "the whole market".
 */
export interface WpSavedCriteria {
  search?: string
  /** Server kind: `mon` | `item` | `bundle`. Absent = all kinds. */
  kind?: string
  formats?: WpFormat[]
  rarities?: WpRarity[]
  /** Lowercase English type keys. */
  types?: string[]
  shinyOnly?: boolean
  legendaryOnly?: boolean
  perfectOnly?: boolean
  /** ₽ ceiling; absent = no ceiling. */
  priceMax?: number
}

const KIND_BY_TAB: Partial<Record<WpKindTab, string>> = { pokemon: "mon", objeto: "item", lote: "bundle" }
const TAB_BY_KIND: Record<string, WpKindTab> = { mon: "pokemon", item: "objeto", bundle: "lote" }

/** URL state -> the criteria to store. */
export function filtersToCriteria(f: MarketFilters): WpSavedCriteria {
  const c: WpSavedCriteria = {}
  const search = f.q.trim().slice(0, 80)
  if (search) c.search = search
  const kind = KIND_BY_TAB[f.tipo]
  if (kind) c.kind = kind
  if (f.formats.length) c.formats = [...f.formats]
  if (f.rarities.length) c.rarities = [...f.rarities]
  if (f.types.length) c.types = [...f.types]
  if (f.shiny) c.shinyOnly = true
  if (f.legendary) c.legendaryOnly = true
  if (f.perfect) c.perfectOnly = true
  if (f.max !== null && f.max < PRICE_CAP) c.priceMax = f.max
  return c
}

/**
 * Stored criteria -> URL state. Goes through the URL parser so anything the server returns
 * that the market does not understand (an old format, a type that no longer exists) falls
 * back to its default instead of breaking the page.
 */
export function criteriaToFilters(c: WpSavedCriteria | null | undefined): MarketFilters {
  const sp = new URLSearchParams()
  if (c?.search) sp.set("q", c.search)
  if (c?.kind && TAB_BY_KIND[c.kind]) sp.set("tipo", TAB_BY_KIND[c.kind])
  if (c?.formats?.length) sp.set("formats", c.formats.join(","))
  if (c?.rarities?.length) sp.set("rarities", c.rarities.join(","))
  if (c?.types?.length) sp.set("types", c.types.join(","))
  if (c?.shinyOnly) sp.set("shiny", "1")
  if (c?.legendaryOnly) sp.set("legendary", "1")
  if (c?.perfectOnly) sp.set("perfect", "1")
  if (typeof c?.priceMax === "number") sp.set("max", String(c.priceMax))
  const { anuncio: _a, cesta: _c, ...filters } = parseMarketParams(sp)
  return { ...DEFAULT_FILTERS, ...filters }
}

/** The Mercado URL that applies these criteria (what «Aplicar» opens). */
export function criteriaHref(c: WpSavedCriteria | null | undefined): string {
  return marketHref(criteriaToFilters(c))
}

type Tr = (key: string, values?: Record<string, string | number>) => string

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * Human labels for the criteria, one per condition; `[]` for «the whole market». `typeName`
 * turns a type key into its name (`useTypeName`); without it the key is capitalised.
 */
export function criteriaLabels(
  c: WpSavedCriteria | null | undefined,
  t: Tr,
  fmtMoney: (n: number) => string,
  typeName: (type: string) => string = cap,
): string[] {
  const f = criteriaToFilters(c)
  const out: string[] = []
  if (f.q.trim()) out.push(`«${f.q.trim()}»`)
  if (f.tipo === "pokemon") out.push(t("mercado.kindMon"))
  else if (f.tipo === "objeto") out.push(t("mercado.kindItem"))
  else if (f.tipo === "lote") out.push(t("lobusco.kindBundle"))
  for (const x of f.formats) out.push(t(`status.format.${x}.label`))
  for (const x of f.rarities) out.push(t(`status.rarity.${x}`))
  for (const x of f.types) out.push(t("mercado.chipType", { type: typeName(x) }))
  if (f.shiny) out.push(t("filters.shinyOnly"))
  if (f.legendary) out.push(t("filters.legendaryOnly"))
  if (f.perfect) out.push(t("filters.perfectIv"))
  if (f.max !== null && f.max < PRICE_CAP) out.push(t("rail.upTo", { amount: fmtMoney(f.max) }))
  return out
}

export const SAVED_NAME_MAX = 40

/** Default name for the save dialog: the search text, else the first condition, else a generic one. */
export function defaultSearchName(labels: string[], fallback: string): string {
  const first = labels[0] ?? fallback
  return first.replace(/[«»]/g, "").trim().slice(0, SAVED_NAME_MAX) || fallback
}
