import { MEW, MEW_UNIT_TYPES, mewHuman, mewRarityColor, type MewRec } from "../mew-util"
import { MEW_COLLAR, mewCollarGlyph, mewCollarName, mewMana, mewWax } from "../record-face"

// Pure codex configuration: per-category filters/sort, the search-text projection,
// title accessor and the deep-link hash helpers. No React — imported by the state
// hook and kept separate so the filter/sort rules are editable in one place.

/** How many entries each view draws before "show more": cards carry text and
 *  art, rows and icons are cheap. */
export const CX_CAP: Record<MewView, number> = { cards: 60, icons: 168, rows: 100 }
export type MewView = "cards" | "icons" | "rows"

/**
 * The section's four signs. Every category lives under exactly one of them;
 * `cats` is the builder, which is a screen of its own (see `../nav`).
 */
export type MewArea = "codex" | "classes" | "run" | "cats"

/** The codex home: every category at once. Not a dataset category. */
export const MEW_HOME = "all"

/** Codex categories in reading order: what a run asks about first. */
export const MEW_CODEX_CATS = ["abilities", "passives", "items", "mutations", "keywords", "characters", "sets", "furniture", "statuses", "story_cats"]

export function mewAreaOf(cat: string): MewArea {
  if (cat === "classes") return "classes"
  if (cat === "maps" || cat === "events") return "run"
  return "codex"
}
/** Categories whose record IS the page rather than a sheet beside a list. */
export const mewIsPage = (cat: string) => mewAreaOf(cat) !== "codex"

export interface FilterDef {
  key: string
  label: string
  from: (r: MewRec) => string
  order?: string[]
  labelFn?: (v: string) => string
  labelKey?: string
  colorFn?: (v: string) => string
  /** Glyph drawn on the chip (class collars). */
  glyphFn?: (v: string) => string | undefined
}

/** Records a list leaves out until asked: bare numbered mutations, and the
 *  upgraded copy of every spell. */
export const mewFolded = (r: MewRec): boolean => !!r.numbered || !!r.upgraded

const COLLARS = [...Object.keys(MEW_COLLAR)]
const manaBucket = (r: MewRec): string => {
  const m = mewMana("abilities", r)
  if (m == null) return ""
  if (m === "X") return "X"
  const n = Number(m)
  return n === 0 ? "0" : n <= 2 ? "1–2" : n <= 4 ? "3–4" : n <= 6 ? "5–6" : "7+"
}

export const CX_FILTERS: Record<string, FilterDef[]> = {
  items: [
    { key: "kind", label: "filter.kind.label", from: (r) => r.kind || "", order: ["weapon", "head", "face", "neck", "trinket"], labelFn: (v) => "filter.kind." + v },
    { key: "rarity", label: "filter.rarity", from: (r) => r.rarity || "", order: ["common", "uncommon", "rare", "very_rare"], labelFn: (v) => "data.rarity." + v, colorFn: (v) => mewWax(v) ?? mewRarityColor(v) },
  ],
  characters: [
    { key: "faction", label: "filter.faction", from: (r) => r.faction || "", labelFn: (v) => "data.faction." + v, colorFn: (v) => "hsl(" + MEW.faction(v).hue + " 70% 60%)" },
    { key: "type", label: "filter.type", from: (r) => r.type || "", order: ["boss"], labelFn: (v) => (MEW_UNIT_TYPES.includes(v) ? "data.unit." + v : mewHuman(v)) },
  ],
  abilities: [
    { key: "collar", label: "filter.cls.label", from: (r) => String(r.collar || "—"), order: [...COLLARS, "—"], labelFn: (v) => (v === "—" ? "filter.cls.enemies" : mewCollarName(v)), glyphFn: (v) => (v === "—" ? undefined : mewCollarGlyph(v)) },
    { key: "group", label: "filter.type", from: (r) => String(r.group || ""), order: ["attack", "defense", "move", "misc"], labelFn: (v) => "classGroup." + v },
    { key: "mana", label: "label.mana", from: manaBucket, order: ["0", "1–2", "3–4", "5–6", "7+", "X"] },
  ],
  passives: [
    { key: "cls", label: "filter.cls.label", from: (r) => r.cls || "—", order: [...COLLARS, "Disorder", "—"], labelFn: (v) => (v === "—" ? "filter.cls.general" : v === "Disorder" ? "filter.cls.disorders" : mewCollarName(v)), glyphFn: (v) => (MEW_COLLAR[v] ? mewCollarGlyph(v) : undefined) },
  ],
  keywords: [],
  // Events deliberately have no facets: the only field they carried was the raw
  // `subject_frame` art id, which is an asset name, not something to browse by.
  events: [],
  classes: [],
  maps: [
    { key: "act", label: "filter.act", from: (r) => String(r.act || ""), labelKey: "browse.act", labelFn: (v) => "browse.act" },
  ],
  furniture: [
    { key: "stat", label: "filter.furniture.stat", from: (r) => {
      const stats = (r.stats || {}) as Record<string, number>
      // Facet only on the five room stats — the bespoke idol effects
      // (FoodStorage, FightRisk, …) have no filter labels and one record each.
      const keys = Object.keys(stats)
        .filter((k) => ["comfort", "appeal", "stimulation", "health", "evolution"].includes(k))
        .sort((a, b) => (stats[b] || 0) - (stats[a] || 0))
      return keys.length ? keys[0] : ""
    }, order: ["comfort", "appeal", "stimulation", "health", "evolution"], labelFn: (v) => "filter.furniture." + v },
    { key: "special", label: "filter.furniture.special", from: (r) => {
      if (r.removed) return "removed"
      if (r.special) return "special"
      return "normal"
    }, order: ["special", "removed", "normal"], labelFn: (v) => "filter.furniture." + v },
  ],
  mutations: [
    { key: "body_part", label: "filter.mutations.bodyPart", from: (r) => r.body_part || "", labelFn: (v: string) => "filter.mutations." + v },
  ],
  sets: [],
  story_cats: [],
  statuses: [
    { key: "status_kind", label: "filter.statuses.kind", from: (r) => (r as any).status_kind || "", order: ["weather", "injuries", "elite_buffs"], labelFn: (v: string) => "filter.statuses." + v },
  ],
}

export const CX_SORT: Record<string, { v: string; label: string }[]> = {
  items: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
    { v: "rarity", label: "sort.rarity" },
    { v: "kind", label: "sort.kind" },
  ],
  characters: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
    { v: "hp", label: "sort.hp" },
    { v: "faction", label: "sort.faction" },
  ],
  abilities: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
    { v: "mana", label: "sort.mana" },
    { v: "damage", label: "sort.damage" },
  ],
  passives: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  keywords: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  events: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  classes: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  maps: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  furniture: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
    { v: "comfort", label: "sort.furniture.comfort" },
    { v: "appeal", label: "sort.furniture.appeal" },
    { v: "stimulation", label: "sort.furniture.stimulation" },
  ],
  mutations: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  sets: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  story_cats: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
  statuses: [
    { v: "default", label: "sort.default" },
    { v: "name", label: "sort.name" },
  ],
}

export function cxSearchText(cat: string, r: MewRec): string {
  const extra = [r.id, r.aliases, r.alias, r.quest_item_alias, r.nk, r.tk, r.dk]
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .filter((value) => value != null && value !== "")
  const search = (...parts: unknown[]) => parts.concat(extra).join(" ").toLowerCase()

  if (cat === "items") return search(r.name, r.desc, r.kind)
  if (cat === "characters") return search(r.name, r.tip, r.faction, r.type)
  if (cat === "abilities") return search(r.name, r.desc, r.cls, r.tags)
  if (cat === "passives") return search(r.name, r.desc, r.cls)
  if (cat === "keywords") return search(r.name, r.tip)
  if (cat === "events") return search(r.name, r.subject, r.prompt)
  if (cat === "maps") return search(r.name, r.tileset, r.chapter, r.act)
  if (cat === "furniture") return search(r.name, r.desc)
  if (cat === "mutations") return search(r.name, r.desc, r.body_part, r.statMods)
  if (cat === "sets") return search(r.name, r.desc)
  if (cat === "story_cats") return search(r.name, r.desc, r.voice)
  if (cat === "statuses") return search(r.name, r.desc, r.status_kind, r.effects, r.passives)
  return search(r.name || r.id)
}
export function cxTitle(r: MewRec): string { return r.name || r.id }

export type TrailItem = { key: string; cat: string; id: string; name: string }

export interface MewSel { cat: string; id: string }

export interface MewAddress {
  /** What is being browsed: the home, a codex category, or a page category. */
  cat: string
  /** The page's own record (class, zone, event) when `cat` is a page. */
  page: string | null
  /** The record open in the side sheet, from any category. */
  sel: MewSel | null
  /** The zone an event is being read from. */
  zone: string | null
  q: string
  filters: Record<string, string>
  sort: string
}

/**
 * The codex address, encoded and decoded.
 *
 * Pure string functions: the desktop app has no address bar to read — the hash
 * is carried by `MewNav` (see `../nav`) and only its BACKING differs between
 * the hosts. `c` and `id` keep their old meaning, so a link copied before the
 * side sheet existed still opens the same entry; `s`/`sid` name a sheet record
 * from a different category than the one behind it.
 */
export function cxParseHash(hash: string): MewAddress {
  const p = new URLSearchParams(hash.split("?")[1] || "")
  const filters: Record<string, string> = {}
  for (const [key, val] of p.entries()) {
    if (key.startsWith("f_")) filters[key.substring(2)] = val
  }
  const c = p.get("c")
  const cat = c && MEW.catBy[c] ? c : MEW_HOME
  const id = p.get("id")
  const s = p.get("s")
  const sid = p.get("sid")
  const page = mewIsPage(cat)
  return {
    cat,
    page: page ? id : null,
    sel: s && sid && MEW.catBy[s] ? { cat: s, id: sid } : !page && id && cat !== MEW_HOME ? { cat, id } : null,
    zone: p.get("z"),
    q: p.get("q") || "",
    filters,
    sort: p.get("sort") || "default",
  }
}

/** The inverse: `"?c=items&id=SkullCap"`, or `""` when there is nothing to say. */
export function cxBuildHash(a: Partial<MewAddress>): string {
  const p = new URLSearchParams()
  if (a.cat && a.cat !== MEW_HOME) p.set("c", a.cat)
  if (a.page) p.set("id", a.page)
  if (a.sel) {
    if (a.sel.cat === a.cat) p.set("id", a.sel.id)
    else { p.set("s", a.sel.cat); p.set("sid", a.sel.id) }
  }
  if (a.zone) p.set("z", a.zone)
  if (a.q) p.set("q", a.q)
  if (a.sort && a.sort !== "default") p.set("sort", a.sort)
  for (const [key, val] of Object.entries(a.filters || {})) {
    if (val) p.set("f_" + key, val)
  }
  return p.toString() ? "?" + p.toString() : ""
}
