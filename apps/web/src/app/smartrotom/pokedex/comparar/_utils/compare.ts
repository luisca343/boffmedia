import type { BattleStats } from "@/types/Pokemon"

const BASE = "/smartrotom/pokedex/comparar"

/** One side of the comparison as the address spells it: `6` (the base form) or `6:mega-x`. */
export type SlotParse = { kind: "empty" } | { kind: "bad" } | { kind: "ok"; dex: number; form: string }

/** `?a=` / `?b=`: a dex number with an optional `:form`. Absent is empty; anything else that does not parse is bad. */
export function parseSlot(raw: string | null | undefined): SlotParse {
  if (raw === null || raw === undefined || raw === "") return { kind: "empty" }
  const match = /^(\d{1,4})(?::([a-z0-9_-]{1,40}))?$/i.exec(raw)
  if (!match) return { kind: "bad" }
  const dex = Number(match[1])
  if (dex < 1) return { kind: "bad" }
  return { kind: "ok", dex, form: (match[2] ?? "base").toLowerCase() }
}

/** The address spelling of a side (the base form leaves `:form` out). */
export function slotParam(dex: number, form: string): string {
  return form === "base" || form === "" ? String(dex) : `${dex}:${form}`
}

/** The comparison's address; an empty side is left out. */
export function compareHref(a: string | null, b: string | null): string {
  const query = [a ? `a=${encodeURIComponent(a)}` : "", b ? `b=${encodeURIComponent(b)}` : ""].filter(Boolean).join("&")
  return query ? `${BASE}?${query}` : BASE
}

/** The same comparison with the sides exchanged. */
export function swapHref(a: string | null, b: string | null): string {
  return compareHref(b, a)
}

/** The index of a form by name, `base` standing for the first form; -1 when the species has no such form. */
export function formIndexOf(forms: readonly { name?: string | null }[] | undefined, form: string): number {
  if (!forms?.length) return -1
  if (form === "base") {
    const named = forms.findIndex((f) => !f.name || f.name.toLowerCase() === "base")
    return named >= 0 ? named : 0
  }
  return forms.findIndex((f) => (f.name ?? "").toLowerCase() === form)
}

export const STAT_KEYS = ["hp", "attack", "defense", "specialAttack", "specialDefense", "speed"] as const
export type StatKey = (typeof STAT_KEYS)[number]

export type StatRow = { key: StatKey | "total"; a: number; b: number; side: "a" | "b" | "tie" }

const sideOf = (a: number, b: number): StatRow["side"] => (a === b ? "tie" : a > b ? "a" : "b")

/** The six base stats and their total, paired; `side` is the larger one (the number and the label say it, not the colour). */
export function statRows(a: BattleStats | undefined, b: BattleStats | undefined): StatRow[] {
  if (!a || !b) return []
  const rows: StatRow[] = STAT_KEYS.map((key) => ({ key, a: a[key] ?? 0, b: b[key] ?? 0, side: sideOf(a[key] ?? 0, b[key] ?? 0) }))
  const total = (stats: BattleStats) => STAT_KEYS.reduce((sum, key) => sum + (stats[key] ?? 0), 0)
  rows.push({ key: "total", a: total(a), b: total(b), side: sideOf(total(a), total(b)) })
  return rows
}
