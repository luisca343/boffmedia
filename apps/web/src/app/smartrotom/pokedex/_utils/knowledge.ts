import { PokedexStatus } from "../dexUtils"

/** What the player's Pokédex knows about one species or form: nothing, a sighting, or a capture. */
export type Knowledge = "unseen" | "seen" | "caught"

/**
 * The facts a screen can show, named by what they are. Owner decision D18: an unseen Pokémon shows
 * only its silhouette, number and region; a seen one shows art, name and types plus what a sighting
 * reasonably reveals; a captured one shows everything. The table below is the one place that says so.
 */
export type Facet =
  // A sighting reveals these:
  | "name"
  | "types"
  | "description"
  | "size"
  | "effectiveness"
  | "evolution"
  | "spawns"
  | "variants"
  // Only a capture reveals these:
  | "captureRate"
  | "abilities"
  | "ride"
  | "breeding"
  | "training"
  | "stats"
  | "moves"

const FROM_SEEN: readonly Facet[] = ["name", "types", "description", "size", "effectiveness", "evolution", "spawns", "variants"]

/** The knowledge level of a Pokédex status: a shiny is a capture, anything not seen is unseen. */
export function knowledgeLevel(status: PokedexStatus): Knowledge {
  if (status === PokedexStatus.CAUGHT || status === PokedexStatus.SHINY) return "caught"
  if (status === PokedexStatus.SEEN) return "seen"
  return "unseen"
}

/** Whether a player at this level may see this fact. */
export function reveals(level: Knowledge, facet: Facet): boolean {
  if (level === "caught") return true
  if (level === "seen") return FROM_SEEN.includes(facet)
  return false
}
