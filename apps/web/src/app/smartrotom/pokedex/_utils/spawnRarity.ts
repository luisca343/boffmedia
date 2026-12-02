import type { PossibleSpawn } from "../_components/PossibleSpawns"
import { entryLabel } from "./entryNames"

/**
 * Rarity tiers for live spawns, from the per-spawn `percentage` the mod reports
 * (the chance that a given spawn roll around the player is this entry).
 * Thresholds are absolute, so a biome where everything is ~5 % honestly reads as
 * all-common instead of being stretched into fake tiers.
 */
export const RARITY_ORDER = ["legendary", "ultra", "rare", "uncommon", "common"] as const
export type RarityTier = (typeof RARITY_ORDER)[number]

export function classifyRarity(percentage: number): RarityTier {
  if (!Number.isFinite(percentage)) return "common"
  if (percentage <= 0.001) return "legendary"
  if (percentage <= 0.1) return "ultra"
  if (percentage <= 0.5) return "rare"
  if (percentage <= 2) return "uncommon"
  return "common"
}

/** Enough decimals that a 0.0004 % roll never prints as 0.00. */
export function formatPercentage(pct: number): string {
  if (!Number.isFinite(pct)) return "—"
  if (pct <= 0.0009) return pct.toFixed(4)
  if (pct < 0.1) return pct.toFixed(3)
  return pct.toFixed(2)
}

/** Rarest first (lowest chance), then by dex so the order is stable between refreshes. */
export function byRarity(a: PossibleSpawn, b: PossibleSpawn): number {
  const pa = Number.isFinite(a.percentage) ? a.percentage : Infinity
  const pb = Number.isFinite(b.percentage) ? b.percentage : Infinity
  return pa - pb || a.dex - b.dex || (a.form || "").localeCompare(b.form || "")
}

export function spawnKey(s: PossibleSpawn): string {
  return `${s.dex}:${s.form || "base"}:${s.palette || "none"}`
}

type Translator = Parameters<typeof entryLabel>[0]

/**
 * Display name for a spawn: species + form (+ palette, e.g. "Shiny"). An unseen
 * spawn is a single "???" — never one "???" per part, which read as "??? ???".
 */
export function spawnLabel(t: Translator, s: PossibleSpawn, unseen: boolean): string {
  if (unseen) return "???"
  const base = entryLabel(t, s.species, s.form || "base")
  const palette = s.palette && s.palette !== "none" ? s.palette : ""
  if (!palette) return base
  const key = `palette_${palette}`
  return `${base} ${t.has(key) ? t(key) : palette}`.trim()
}
