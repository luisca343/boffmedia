import { TYPE_EFF } from "@boffmedia/pokemon-identity"

export interface SharedWeakness {
  type: string
  /** Members that this type hits super-effectively. */
  count: number
}

/** Same chart the Pokédex and TypeMatchups read; a missing pair is neutral. */
const multiplier = (attack: string, defend: string): number => {
  const row = (TYPE_EFF as Record<string, Record<string, number>>)[attack]
  const key = Object.keys(row ?? {}).find((k) => k.toLowerCase() === defend)
  return key ? row[key] : 1
}

/**
 * Types that hit two or more members super-effectively, most-hit first.
 * `members` is one list of (lowercase) types per Pokémon, e.g. from `typesOf`.
 */
export function teamWeaknesses(members: string[][]): SharedWeakness[] {
  const out: SharedWeakness[] = []
  for (const attackRaw of Object.keys(TYPE_EFF)) {
    const attack = attackRaw.toLowerCase()
    let count = 0
    for (const types of members) {
      if (types.length === 0) continue
      const mult = types.reduce((m, t) => m * multiplier(attackRaw, t.toLowerCase()), 1)
      if (mult > 1) count++
    }
    if (count >= 2) out.push({ type: attack, count })
  }
  return out.sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
}
