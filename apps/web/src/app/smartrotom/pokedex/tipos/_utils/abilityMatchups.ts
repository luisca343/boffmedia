import { defenceOf } from "./effectiveness"

/**
 * Abilities that change what a Pokémon takes from an attacking type (SS-03). The API serves ability
 * text only, never its effect on matchups, so the well-known cases live here, keyed by the ability key
 * the catalogue uses (`Levitate`, `Thick Fat` and `ThickFat` are the same key). Each entry cites where
 * the rule comes from. Disguise is not here: it blocks one hit, it does not change a type matchup.
 *
 * kind "immune": the listed types no longer affect it (absorbing abilities heal instead).
 * kind "half":   the listed types do half damage; read as a sentence, never as a multiplier.
 * kind "dry":    Dry Skin, immune to the first type and hurt more by the second.
 */
export type AbilityMatchup = { kind: "immune"; types: string[] } | { kind: "half"; types: string[] } | { kind: "dry"; immune: string; weak: string }

export const ABILITY_MATCHUPS: Record<string, AbilityMatchup> = {
  // Bulbapedia, "Levitation (Ability)": immune to Ground-type moves.
  levitate: { kind: "immune", types: ["ground"] },
  // Bulbapedia, "Water Absorb (Ability)": Water-type moves heal it instead.
  waterabsorb: { kind: "immune", types: ["water"] },
  // Bulbapedia, "Volt Absorb (Ability)": Electric-type moves heal it instead.
  voltabsorb: { kind: "immune", types: ["electric"] },
  // Bulbapedia, "Lightning Rod (Ability)": draws Electric-type moves and is unaffected by them.
  lightningrod: { kind: "immune", types: ["electric"] },
  // Bulbapedia, "Storm Drain (Ability)": draws Water-type moves and is unaffected by them.
  stormdrain: { kind: "immune", types: ["water"] },
  // Bulbapedia, "Flash Fire (Ability)": immune to Fire-type moves.
  flashfire: { kind: "immune", types: ["fire"] },
  // Bulbapedia, "Sap Sipper (Ability)": immune to Grass-type moves.
  sapsipper: { kind: "immune", types: ["grass"] },
  // Bulbapedia, "Thick Fat (Ability)": Fire- and Ice-type moves do half damage.
  thickfat: { kind: "half", types: ["fire", "ice"] },
  // Bulbapedia, "Dry Skin (Ability)": immune to Water-type moves, takes more from Fire-type moves.
  dryskin: { kind: "dry", immune: "water", weak: "fire" },
}

export type AbilityNote = { ability: string; hidden: boolean; matchup: AbilityMatchup }

const keyOf = (ability: string) => ability.replace(/\s+/g, "").toLowerCase()

/**
 * The notes for a Pokémon: only abilities it really has (hidden ones included, flagged), and only when
 * the ability changes this typing's matchup — Levitate on a Flying type, already immune, says nothing.
 */
export function abilityNotes(abilities: { abilities?: string[]; hiddenAbilities?: string[] } | undefined, types: string[]): AbilityNote[] {
  if (!abilities || types.length === 0) return []
  const defence = defenceOf(types)
  const out: AbilityNote[] = []
  const add = (list: string[] | undefined, hidden: boolean) => {
    for (const ability of list ?? []) {
      const matchup = ABILITY_MATCHUPS[keyOf(ability)]
      if (!matchup) continue
      const changes =
        matchup.kind === "dry" ? true : matchup.kind === "immune" ? matchup.types.some((tp) => (defence[tp] ?? 1) !== 0) : matchup.types.some((tp) => (defence[tp] ?? 1) > 0)
      if (changes && !out.some((n) => keyOf(n.ability) === keyOf(ability))) out.push({ ability, hidden, matchup })
    }
  }
  add(abilities.abilities, false)
  add(abilities.hiddenAbilities, true)
  return out
}

/** Where every rule above comes from; the analysis names it next to the notes. */
export const ABILITY_SOURCE = "Bulbapedia"
