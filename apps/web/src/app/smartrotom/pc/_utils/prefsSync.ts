import type { PcPrefs, UpsertPcPrefsDto } from "@boffmedia/shared"
import type { PokemonFilter, SmartView } from "../_types/pc.types"
import { BOX_THEMES, type BoxTheme } from "./boxThemes"
import type { BoxMetaMap } from "./boxMeta"
import { TOTAL_BOXES } from "./constants"

/** The three things that follow the account. */
export interface PrefsSnapshot {
  boxMeta: BoxMetaMap
  savedViews: SmartView[]
  tileMarks: boolean
  /** Epoch ms of the previous visit; null until the account has one. */
  lastVisit?: number | null
}

const isTheme = (v: unknown): v is BoxTheme => typeof v === "string" && (BOX_THEMES as readonly string[]).includes(v)

/** The wire carries boxMeta as an array (so the API can validate it); the store keeps a map. */
export function toWire(s: PrefsSnapshot): UpsertPcPrefsDto {
  const boxMeta = Object.entries(s.boxMeta)
    .map(([k, v]) => ({ box: Number(k), name: v?.name, theme: v?.theme }))
    .filter((b) => Number.isInteger(b.box) && b.box >= 0 && b.box < TOTAL_BOXES && (b.name || b.theme))
    .sort((a, b) => a.box - b.box)
  const savedViews = s.savedViews
    .filter((v) => typeof v.name === "string" && v.name.trim() !== "")
    .map((v) => ({ id: v.id, name: v.name as string, filters: { ...(v.filters ?? {}) }, search: v.search || undefined }))
  return { boxMeta, savedViews, settings: { tileMarks: s.tileMarks, ...(s.lastVisit != null ? { lastVisit: s.lastVisit } : {}) } } as UpsertPcPrefsDto
}

export function fromWire(p: PcPrefs): PrefsSnapshot {
  const boxMeta: BoxMetaMap = {}
  for (const b of p.boxMeta ?? []) {
    if (!Number.isInteger(b.box) || b.box < 0 || b.box >= TOTAL_BOXES) continue
    boxMeta[b.box] = { name: b.name || undefined, theme: isTheme(b.theme) ? b.theme : undefined }
  }
  const savedViews: SmartView[] = (p.savedViews ?? []).map((v) => ({
    id: v.id,
    name: v.name,
    icon: "bookmark",
    tone: "info",
    filters: v.filters as PokemonFilter,
    search: v.search,
  }))
  return { boxMeta, savedViews, tileMarks: p.settings?.tileMarks ?? true, lastVisit: p.settings?.lastVisit ?? null }
}

export const hasLocalData = (s: PrefsSnapshot): boolean =>
  Object.keys(s.boxMeta).length > 0 || s.savedViews.length > 0 || !s.tileMarks

export type FirstLoad = "adopt" | "upload" | "none"

/** Server row wins; with no row, local data is uploaded once; with neither there is nothing to do. */
export function decideFirstLoad(server: PcPrefs | null, local: PrefsSnapshot): FirstLoad {
  if (server) return "adopt"
  return hasLocalData(local) ? "upload" : "none"
}
