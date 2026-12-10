import { getPokemonDefense, typeChart } from "../../dexUtils"
import { ALL_TYPES } from "../../_utils/typeColors"

/**
 * One colour per multiplier, the same everywhere on the Tipos page: warm = a lot of damage,
 * cool = little, violet = none, neutral = no fill. The side (attacking or defending) is said by
 * the labels, never by flipping the colours, so ×2 reads the same in the table and in the analysis.
 */
export const TONES: Record<string, { fg: string; bg: string }> = {
  "4": { fg: "#fecaca", bg: "rgba(239,68,68,.34)" },
  "2": { fg: "#fdba74", bg: "rgba(249,115,22,.2)" },
  "1": { fg: "#97a6bb", bg: "rgba(255,255,255,.025)" },
  "0.5": { fg: "#7dd3fc", bg: "rgba(56,189,248,.14)" },
  "0.25": { fg: "#a5f3fc", bg: "rgba(34,211,238,.28)" },
  "0": { fg: "#d8b4fe", bg: "rgba(168,85,247,.24)" },
}

/**
 * The one way a multiplier is printed: ×4 ×2 ×1 ×0,5 ×0,25 ×0 (a decimal comma in Spanish, a point in
 * English). No fraction glyphs anywhere, so the analysis, the table, its legend and the entry agree.
 */
export function formatMultiplier(m: number, locale: string): string {
  return `×${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(m)}`
}

export const tone = (m: number) => TONES[String(m)] ?? TONES["1"]

/** Damage each attacking type deals to this one- or two-type defender. */
export function defenceOf(types: string[]): Record<string, number> {
  return types.length ? getPokemonDefense(types[0], types[1] ?? "") : {}
}

/**
 * What the chosen types hit, with moves of those types: against each defending type, the best
 * multiplier either of them gets — the coverage a Pokémon of that typing has from its own moves.
 */
export function coverageOf(types: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const def of ALL_TYPES) out[def] = Math.max(...types.map((atk) => typeChart[atk]?.[def] ?? 1))
  return out
}

/** Types grouped by multiplier, in the order given; multipliers with no types are dropped. */
export function groupByMultiplier(map: Record<string, number>, order: number[]): { m: number; types: string[] }[] {
  return order.map((m) => ({ m, types: ALL_TYPES.filter((tp) => (map[tp] ?? 1) === m) })).filter((g) => g.types.length > 0)
}

export type MultiplierGroup = { m: number; types: string[] }

/**
 * What a defender takes from each of the 18 attacking types, split so that every type sits in exactly
 * one place: weak (×4 then ×2), resists (×0,5 then ×0,25), immune (×0) or neutral (×1).
 */
export function answerFor(types: string[]): { weak: MultiplierGroup[]; resists: MultiplierGroup[]; immune: string[]; neutral: string[] } {
  const map = defenceOf(types)
  const groups = (order: number[]) => groupByMultiplier(map, order)
  return {
    weak: groups([4, 2]),
    resists: groups([0.5, 0.25]),
    immune: groups([0])[0]?.types ?? [],
    neutral: groups([1])[0]?.types ?? [],
  }
}

/** What moves of one type do to each defending type: hard, little, or nothing. */
export function attacksFor(type: string): { strong: string[]; weak: string[]; none: string[] } {
  const row = typeChart[type] ?? {}
  const by = (test: (m: number) => boolean) => ALL_TYPES.filter((def) => test(row[def] ?? 1))
  return { strong: by((m) => m > 1), weak: by((m) => m > 0 && m < 1), none: by((m) => m === 0) }
}

/** `?tipos=fire,flying` → up to two known, distinct types. */
export function parseTypes(raw: string | null | undefined): string[] {
  const out: string[] = []
  for (const tp of (raw ?? "").toLowerCase().split(",")) if (ALL_TYPES.includes(tp) && !out.includes(tp)) out.push(tp)
  return out.slice(0, 2)
}

/**
 * Picking a type: a new one fills the free slot (a third replaces the second), a chosen one is
 * removed, down to nothing picked.
 */
export function pickType(selected: string[], tp: string): string[] {
  if (selected.includes(tp)) return selected.filter((s) => s !== tp)
  return selected.length < 2 ? [...selected, tp] : [selected[0], tp]
}
