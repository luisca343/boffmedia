import type { ExtendedPokemonW } from "@/types/dto/pc-pokemon.dto"
import { hasItem, isShiny, moveName, prettyItem } from "./derive"
import { normaliseName } from "./names"

/** Normalised species key (`pixelmon_<key>` in en forms.json) -> English display name. */
export type EnSpeciesTable = Map<string, string>

/**
 * Where the en display name is not what Showdown calls it. Small and hand-kept (owner Q13):
 * keyed by the normalised species, or by species + form for a form that needs its own name.
 */
export const SHOWDOWN_NAME_OVERRIDES: Record<string, string> = {
  nidoranfemale: "Nidoran-F",
  nidoranmale: "Nidoran-M",
  typenull: "Type: Null",
  // Pixelmon form names that Showdown spells as a region.
  alolan: "Alola",
  galarian: "Galar",
  hisuian: "Hisui",
  paldean: "Paldea",
}

const NO_FORM = new Set(["", "none", "normal", "base", "default"])
const STAT_NAMES = ["HP", "Atk", "Def", "SpA", "SpD", "Spe"]

let enTable: Promise<EnSpeciesTable> | null = null

/** Lazy: the en catalog is only fetched when someone copies a team. */
export function loadEnSpecies(): Promise<EnSpeciesTable> {
  enTable ??= import("../../../../../locales/en/smartrotom/pokedex/forms.json")
    .then((m) => {
      const src = (m as unknown as { default: { pokedex: Record<string, string> } }).default.pokedex
      const out: EnSpeciesTable = new Map()
      for (const [k, v] of Object.entries(src)) {
        if (k.startsWith("pixelmon_") && !k.endsWith("_description")) out.set(normaliseName(k.slice(9)), v)
      }
      return out
    })
    .catch((e) => {
      enTable = null // retry on the next copy
      throw e
    })
  return enTable
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()

/** Showdown species name: en display name (raw species as fallback), then overrides, then the form. */
export function showdownSpecies(p: ExtendedPokemonW, table: EnSpeciesTable): string {
  const key = normaliseName(p.species)
  const form = (p.form ?? "").trim()
  const formKey = normaliseName(form)
  const own = SHOWDOWN_NAME_OVERRIDES[key + formKey]
  if (own) return own
  const base = SHOWDOWN_NAME_OVERRIDES[key] ?? table.get(key) ?? p.species
  if (NO_FORM.has(form.toLowerCase())) return base
  const suffix = SHOWDOWN_NAME_OVERRIDES[formKey] ?? cap(form)
  return `${base}-${suffix}`
}

function statLine(label: string, values: number[] | undefined, skip: (n: number) => boolean): string | null {
  const parts: string[] = []
  STAT_NAMES.forEach((name, i) => {
    const n = values?.[i] ?? 0
    if (!skip(n)) parts.push(`${n} ${name}`)
  })
  return parts.length ? `${label}: ${parts.join(" / ")}` : null
}

/** One Pokémon as a Showdown set. Abilities, moves and natures already arrive in English. */
export function showdownSet(p: ExtendedPokemonW, table: EnSpeciesTable): string {
  const g = (p.gender ?? "").toLowerCase()
  const gender = g === "male" ? " (M)" : g === "female" ? " (F)" : ""
  const lines = [`${showdownSpecies(p, table)}${gender}${hasItem(p) ? ` @ ${prettyItem(p.item)}` : ""}`]
  if (p.ability) lines.push(`Ability: ${p.ability}`)
  if (p.level && p.level !== 100) lines.push(`Level: ${p.level}`)
  if (isShiny(p)) lines.push("Shiny: Yes")
  const evs = statLine("EVs", p.evs, (n) => n <= 0)
  if (evs) lines.push(evs)
  if (p.nature) lines.push(`${p.nature} Nature`)
  const ivs = statLine("IVs", p.ivs, (n) => n >= 31)
  if (ivs) lines.push(ivs)
  for (const m of p.moves ?? []) {
    const name = moveName(m)
    if (name) lines.push(`- ${name}`)
  }
  return lines.join("\n")
}

/** The whole team, sets separated by a blank line. */
export function buildShowdown(members: ExtendedPokemonW[], table: EnSpeciesTable): string {
  return members.map((p) => showdownSet(p, table)).join("\n\n")
}

/** Loads the en names, then builds the text. */
export async function showdownText(members: ExtendedPokemonW[]): Promise<string> {
  return buildShowdown(members, await loadEnSpecies())
}
