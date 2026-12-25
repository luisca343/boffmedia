import { select } from "./mew-store"
import { mewBodyPartLabel, mewClip, mewFactionLabel, mewFill, mewHuman, mewRarityLabel, mewStatNameLabel, mewTokenLabelI18n, MEW_KIND_LABEL, type MewRec } from "./mew-util"

// What a record says on its face — tile, paper card, table row and record sheet
// all read it from here, so the same entry never describes itself two ways.

type T = (key: string, values?: Record<string, string | number | Date>) => string

/** Collar colours: the enamel of each class's tag. */
export const MEW_COLLAR: Record<string, string> = {
  Fighter: "#e0584c", Hunter: "#5fae54", Mage: "#4f93e6", Medic: "#e3c23f", Tank: "#b98b4b",
  Thief: "#a680dd", Monk: "#ee8b36", Butcher: "#cf4a68", Druid: "#2fb79c", Tinkerer: "#52c3d9",
  Necromancer: "#8bc34a", Psychic: "#dd5fd2", Jester: "#f291b6", Colorless: "#9aa3b2",
}
const NO_COLLAR = "#9aa3b2"

/** Rarity wax: the dot on a chip and the corner of an item's tile. */
const RARITY_WAX: Record<string, string> = {
  common: "#9a958c", uncommon: "#5aa14a", rare: "#4f74b8", very_rare: "#a05ccf", quest: "#e0a030", sidequest: "#e0a030", cursed: "#78648f",
}
export function mewWax(rarity?: string): string | undefined {
  return rarity ? RARITY_WAX[rarity.replace(/^consumable_/, "")] : undefined
}

export const mewCollarColor = (id?: string): string => (id && MEW_COLLAR[id]) || NO_COLLAR

/** Token name of a collar's glyph (the Medic still ships its old name). */
export const mewCollarGlyph = (id?: string): string => (id === "Medic" ? "cleric" : String(id || "colorless").toLowerCase())

export const mewCollarName = (id: string): string => select.get("classes", id)?.name || mewHuman(id)

/** The collar a record belongs to: abilities carry it apart from their engine class. */
export function mewCollarOf(cat: string, rec: MewRec): string | undefined {
  if (cat === "classes") return rec.id
  if (cat === "abilities") return typeof rec.collar === "string" ? rec.collar : undefined
  if (cat === "passives") return rec.cls
  return undefined
}

/** Mana cost as printed on the gem: a number, or X when it depends on the cast. */
export function mewMana(cat: string, rec: MewRec): string | null {
  const m = cat === "abilities" ? (rec.cost as { mana?: unknown } | undefined)?.mana : null
  if (m == null) return null
  return typeof m === "number" ? String(m) : "X"
}

export const MEW_STATS = ["str", "dex", "con", "int", "spd", "cha", "lck"] as const

const signed = (v: unknown) => (typeof v === "number" ? (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) : String(v))

/** "+2 FUE · −1 INT" out of a stat map. */
export function mewStatLine(t: T, mods?: Record<string, unknown>): string {
  if (!mods) return ""
  return MEW_STATS.filter((k) => mods[k]).map((k) => `${signed(mods[k])} ${t(`stat.${k}`)}`).join(" · ")
}

export function mewStatLong(t: T, code: string): string {
  const names: Record<string, string> = { str: "strength", dex: "dexterity", con: "constitution", int: "intelligence", spd: "speed", cha: "charisma", lck: "luck" }
  return mewStatNameLabel(t, names[code] || code)
}

const FURNITURE = ["comfort", "stimulation", "appeal", "health", "evolution"]

/** Description with the markup flattened, for cards, rows and hover notes. */
export function mewPlain(t: T, rec: MewRec, max = 170): string {
  const raw = mewClip(rec.desc || rec.tip || rec.prompt, 600).replace(/\[\/?s[^\]]*\]/g, "")
  const flat = mewFill(t, raw).map((s) => (s.t === "img" ? mewTokenLabelI18n(t, s.v) : s.v)).join("")
  return mewClip(flat.replace(/\s+/g, " "), max)
}

/** Mutations have no name in the game, only a part and a number; everywhere
 *  else the record's own name stands. */
export function mewName(t: T, cat: string, rec: MewRec): string {
  if (cat === "mutations" && rec.body_part && rec.num != null) return `${mewBodyPartLabel(t, String(rec.body_part))} #${rec.num}`
  return rec.name
}

export interface MewBadge {
  label: string
  /** "outline" caps, "hp" with the game's heart, or a filled enamel tag. */
  kind?: "o" | "hp"
  color?: string
  glyph?: string
}

export function mewBadges(t: T, cat: string, rec: MewRec): MewBadge[] {
  const out: MewBadge[] = []
  const collar = mewCollarOf(cat, rec)
  if (cat !== "classes" && collar) out.push({ label: mewCollarName(collar), color: mewCollarColor(collar), glyph: mewCollarGlyph(collar) })
  if (cat === "abilities") {
    if (rec.upgraded) out.push({ label: t("label.upgraded"), kind: "o" })
    if (rec.group) out.push({ label: t(`classGroup.${rec.group}`), kind: "o" })
    if (rec.starter) out.push({ label: t("label.starter") })
    if (!collar) out.push({ label: t("label.enemyAbility"), kind: "o" })
  } else if (cat === "items") {
    const kind = String(rec.kind || "").toLowerCase()
    if (kind) out.push({ label: MEW_KIND_LABEL[kind] ? t(`data.kind.${kind}`) : mewHuman(kind), kind: "o" })
    if (rec.rarity) out.push({ label: mewRarityLabel(t, rec.rarity), color: mewWax(rec.rarity) })
    if (rec.cursed && rec.rarity !== "cursed") out.push({ label: t("label.cursed"), color: mewWax("cursed") })
    if (rec.shield) out.push({ label: `${t("label.shield")} ${rec.shield}`, kind: "o" })
  } else if (cat === "mutations") {
    if (rec.body_part) out.push({ label: mewBodyPartLabel(t, String(rec.body_part)), kind: "o" })
    const st = mewStatLine(t, rec.statMods)
    if (st) out.push({ label: st })
  } else if (cat === "characters") {
    if (rec.type === "boss") out.push({ label: t("label.boss"), color: "#d9705f" })
    else if (rec.faction && rec.faction !== "none") out.push({ label: mewFactionLabel(t, rec.faction), kind: "o" })
    if (rec.hp != null) out.push({ label: `${rec.hp} ${t("data.statAbbr.pv")}`, kind: "hp" })
  } else if (cat === "sets") {
    if (rec.pieces_required != null) out.push({ label: t("pop.setPieces", { n: rec.pieces_required }), kind: "o" })
  } else if (cat === "furniture") {
    const st = FURNITURE.filter((k) => rec.stats?.[k]).map((k) => `${signed(rec.stats![k])} ${t(`label.${k}`)}`).join(" · ")
    if (st) out.push({ label: st })
    if (rec.removed) out.push({ label: t("label.removed"), kind: "o" })
  } else if (cat === "keywords") {
    out.push({ label: t("label.statusBadge"), kind: "o" })
  } else if (cat === "statuses") {
    if (typeof rec.status_kind === "string") out.push({ label: t(`filter.statuses.${rec.status_kind}`), kind: "o" })
  } else if (cat === "maps") {
    if (rec.act != null) out.push({ label: `${t("label.act")} ${rec.act}`, kind: "o" })
  }
  return out
}

/** Colour of a tile's dog-ear and of the spotlight behind a record. */
export function mewSpotColor(cat: string, rec: MewRec): string | undefined {
  const collar = mewCollarOf(cat, rec)
  if (collar) return mewCollarColor(collar)
  if (cat === "items") return mewWax(rec.rarity)
  if (cat === "characters") return rec.type === "boss" ? "#d9705f" : undefined
  return undefined
}
