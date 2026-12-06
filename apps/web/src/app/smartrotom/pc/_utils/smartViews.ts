import type { SmartView } from "../_types/pc.types"

/**
 * The always-there views. Every one of them is backed by something real: shiny is
 * a palette, legendary is the dex list, "con objeto" is a non-air held item, and
 * favourite/Competitivo come out of the marks table.
 */
export const SMART_VIEWS: SmartView[] = [
  { id: "sv-shiny", nameKey: "views.builtin.shiny", icon: "sparkles", tone: "warn", filters: { isShiny: true } },
  { id: "sv-legend", nameKey: "views.builtin.legendary", icon: "zap", tone: "info", filters: { isLegendary: true } },
  { id: "sv-fav", nameKey: "views.builtin.favorites", icon: "heart", tone: "bad", filters: { isFavorited: true } },
  { id: "sv-comp", nameKey: "views.builtin.competitive", icon: "sword", tone: "accent", filters: { tag: "Competitivo" } },
  { id: "sv-item", nameKey: "views.builtin.withItem", icon: "tag", tone: "warn", filters: { hasItem: true } },
]

const KEY = "smartrotom-pc-views-v1"

/**
 * User-saved views are a pure client-side convenience (a named bundle of filters),
 * so they live in localStorage rather than costing an endpoint.
 */
export function loadSavedViews(): SmartView[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (v): v is SmartView =>
        !!v && typeof v === "object" && typeof (v as SmartView).id === "string" && typeof (v as SmartView).name === "string",
    )
  } catch {
    return []
  }
}

export function saveSavedViews(views: SmartView[]): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(views))
  } catch {
    // Non-fatal: the view just does not survive a reload.
  }
}
