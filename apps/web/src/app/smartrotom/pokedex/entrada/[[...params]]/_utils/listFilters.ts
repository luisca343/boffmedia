import type { Pokemon } from "@/types/Pokemon"

/**
 * The «Aprende» and «Habilidad» filters of the Pokémon list (RF-40, RF-41). The server answers «who has
 * this move / ability» as a list of species and forms; this module turns that into two lookups and ANDs
 * them onto entries the other filters (region, status, type, search) already narrowed.
 */
export type Learners = { keys: ReadonlySet<string>; dex: ReadonlySet<number> }

export type LearnerRow = { speciesID: number; form?: string | null }

export const learnerKey = (dex: number, form: string | null | undefined) => `${dex}:${form || "base"}`

export function toLearners(rows: readonly LearnerRow[]): Learners {
  const keys = new Set<string>()
  const dex = new Set<number>()
  for (const row of rows) {
    keys.add(learnerKey(row.speciesID, row.form))
    dex.add(row.speciesID)
  }
  return { keys, dex }
}

/** By species any form of it counts; by form only that form does. */
export function hasLearner(learners: Learners, dex: number, form: string, unit: "species" | "forms"): boolean {
  return unit === "species" ? learners.dex.has(dex) : learners.keys.has(learnerKey(dex, form))
}

/** True when the catalogue lists at least one ability for this form (or the species' first form). */
export function hasAbilityData(pokemon: Pokemon, form: string): boolean {
  const match = pokemon.forms?.find((f) => (f.name || "base") === form) ?? pokemon.forms?.[0]
  const list = match?.abilities
  return Boolean(list && (list.abilities?.length || list.hiddenAbilities?.length))
}

type Row = { p: Pokemon; form: string }

/**
 * Keeps the rows that learn the move and carry the ability. A filter that is `null` (not chosen, or its
 * answer has not arrived) leaves the rows as they are. `noData` counts the rows left out because the
 * catalogue lists no abilities for them, so «N sin datos» can say that «not a carrier» may mean «unknown».
 */
export function narrowByLearners<E extends Row>(
  rows: readonly E[],
  unit: "species" | "forms",
  move: Learners | null,
  ability: Learners | null,
): { rows: E[]; noData: number } {
  let noData = 0
  const out: E[] = []
  for (const row of rows) {
    if (move && !hasLearner(move, row.p.dex, row.form, unit)) continue
    if (ability && !hasLearner(ability, row.p.dex, row.form, unit)) {
      if (!hasAbilityData(row.p, row.form)) noData++
      continue
    }
    out.push(row)
  }
  return { rows: out, noData }
}
