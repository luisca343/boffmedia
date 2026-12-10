import type { Aggression, EvYields, Movement, Pokemon } from "@/types/Pokemon"

/** Yes / no / the source says nothing. Never a guess (RF-32). */
export type Tri = "yes" | "no" | "unknown"

const tri = (v: boolean | undefined | null): Tri => (typeof v === "boolean" ? (v ? "yes" : "no") : "unknown")

/** The three «En el servidor» lines. A missing movement object says unknown on all three. */
export function rideLines(movement: Movement | null | undefined): { ride: Tri; fly: Tri; surf: Tri } {
  return { ride: tri(movement?.rideable), fly: tri(movement?.canFly), surf: tri(movement?.canSurf) }
}

/** The wild behaviour as the source states it (timid = flees, passive = ignores, aggressive = attacks); null when absent. */
export function behaviourLine(aggression: Aggression | null | undefined): { flee: number; ignore: number; attack: number } | null {
  if (!aggression) return null
  const { timid, passive, aggressive } = aggression
  if (![timid, passive, aggressive].every((n) => typeof n === "number" && Number.isFinite(n))) return null
  return { flee: timid, ignore: passive, attack: aggressive }
}

/** «Water 1», "WATER_1" and "water1" are the same group. */
function norm(raw: string): string {
  // The source spells the numbered water groups WATER_ONE / WATER_TWO / WATER_THREE.
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^water(one|two|three)$/, (_, n: string) => `water${{ one: 1, two: 2, three: 3 }[n as "one"]}`)
}

export const EGG_GROUP_KEYS = ["monster", "water1", "bug", "flying", "field", "fairy", "grass", "humanlike", "water3", "mineral", "amorphous", "water2", "ditto", "dragon", "undiscovered"] as const

export function eggGroupKey(raw: string): string {
  return norm(raw)
}

export const EXPERIENCE_GROUP_KEYS = ["erratic", "fast", "mediumfast", "mediumslow", "slow", "fluctuating"] as const

export function experienceGroupKey(group: string | null | undefined): string | null {
  return group ? norm(group) : null
}

/** EV yields in the in-game order, only the non-zero ones; null when the species has no yield data at all. */
export function evYieldList(evYields: EvYields | null | undefined): { stat: "hp" | "attack" | "defense" | "specialAttack" | "specialDefense" | "speed"; value: number }[] | null {
  if (!evYields) return null
  const order = ["hp", "attack", "defense", "specialAttack", "specialDefense", "speed"] as const
  return order.filter((stat) => (evYields[stat] ?? 0) > 0).map((stat) => ({ stat, value: evYields[stat] as number }))
}

export type EggPartners = {
  /** The species' own groups, normalised; empty when the source has none. */
  groups: string[]
  /** Null = can breed; otherwise why it cannot. */
  noEggs: "undiscovered" | null
  /** Breeds with Ditto too. */
  ditto: boolean
  partners: { dex: number; name: string }[]
  /** Species beyond the first `limit`. */
  more: number
}

/**
 * Species that share at least one egg group with `eggGroups`, first `limit` by dex, plus how many
 * more there are (A13). The Undiscovered group cannot breed; Ditto breeds with every other group.
 */
export function eggPartners(catalogue: Pokemon[], eggGroups: string[] | null | undefined, dex: number, limit = 12): EggPartners {
  const groups = (eggGroups ?? []).map(norm).filter(Boolean)
  if (groups.includes("undiscovered")) return { groups, noEggs: "undiscovered", ditto: false, partners: [], more: 0 }
  const isDitto = groups.includes("ditto")
  const own = new Set(groups.filter((g) => g !== "ditto"))
  const matches = catalogue
    .filter((p) => p.dex !== dex)
    .filter((p) => {
      const theirs = (p.forms?.[0]?.eggGroups ?? []).map(norm)
      if (theirs.includes("undiscovered") || theirs.includes("ditto") || theirs.length === 0) return false
      return isDitto || theirs.some((g) => own.has(g))
    })
    .sort((a, b) => a.dex - b.dex)
  return {
    groups,
    noEggs: null,
    ditto: !isDitto && groups.length > 0,
    partners: matches.slice(0, limit).map((p) => ({ dex: p.dex, name: p.name })),
    more: Math.max(0, matches.length - limit),
  }
}
