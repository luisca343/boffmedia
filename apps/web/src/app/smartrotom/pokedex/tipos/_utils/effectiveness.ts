import { getPokemonDefense, typeChart } from "../../dexUtils"
import { ALL_TYPES } from "../../_utils/typeColors"

/**
 * One colour per multiplier, the same everywhere on the Tipos page: warm = a lot of damage,
 * cool = little, violet = none, neutral = no fill. The side (attacking or defending) is said by
 * the labels, never by flipping the colours, so ×2 reads the same in the table and in the analysis.
 */
export const TONES: Record<string, { fg: string; bg: string; glyph: string }> = {
  "4": { fg: "#fecaca", bg: "rgba(239,68,68,.34)", glyph: "4" },
  "2": { fg: "#fdba74", bg: "rgba(249,115,22,.2)", glyph: "2" },
  "1": { fg: "#97a6bb", bg: "rgba(255,255,255,.025)", glyph: "" },
  "0.5": { fg: "#7dd3fc", bg: "rgba(56,189,248,.14)", glyph: "½" },
  "0.25": { fg: "#a5f3fc", bg: "rgba(34,211,238,.28)", glyph: "¼" },
  "0": { fg: "#d8b4fe", bg: "rgba(168,85,247,.24)", glyph: "0" },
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

/** `?tipos=fire,flying` → up to two known, distinct types. */
export function parseTypes(raw: string | null | undefined): string[] {
  const out: string[] = []
  for (const tp of (raw ?? "").toLowerCase().split(",")) if (ALL_TYPES.includes(tp) && !out.includes(tp)) out.push(tp)
  return out.slice(0, 2)
}

/**
 * Picking a type: a new one is added (a third replaces the second), a chosen one is removed —
 * except the last, so there is always a typing to analyse.
 */
export function pickType(selected: string[], tp: string): string[] {
  if (selected.includes(tp)) return selected.length > 1 ? selected.filter((s) => s !== tp) : selected
  return selected.length < 2 ? [...selected, tp] : [selected[0], tp]
}
