import { normalizeBiomeKey } from "@/utils/pokemonTranslations"

/**
 * Where and when the player is, as the game reports it next to the spawns. Every field is optional:
 * an older mod sends none of them, and a screen that finds no `place` behaves as it always did.
 */
export type Weather = "CLEAR" | "RAIN" | "STORM"
export type Place = { biome?: string; dayTime?: number; timeSlots?: string[]; weather?: Weather }

const SLOT_NAMES = new Set(["DAWN", "MORNING", "DAY", "MIDDAY", "AFTERNOON", "DUSK", "NIGHT", "MIDNIGHT"])
const WEATHERS = new Set<string>(["CLEAR", "RAIN", "STORM"])

/**
 * What the `GET_USER_DATA` answer says about the place. A field that is missing or malformed is left out;
 * when none is usable the answer is null (an old mod, or a world without the data), never an empty object.
 */
export function parsePlace(raw: unknown): Place | null {
  if (!raw || typeof raw !== "object") return null
  const data = raw as Record<string, unknown>
  const place: Place = {}
  if (typeof data.biome === "string" && data.biome.trim()) place.biome = data.biome.trim().toLowerCase()
  if (typeof data.dayTime === "number" && Number.isFinite(data.dayTime) && data.dayTime >= 0 && data.dayTime < 24000) place.dayTime = Math.floor(data.dayTime)
  if (Array.isArray(data.timeSlots)) {
    const slots = data.timeSlots.filter((slot): slot is string => typeof slot === "string").map((slot) => slot.toUpperCase()).filter((slot) => SLOT_NAMES.has(slot))
    if (slots.length > 0) place.timeSlots = slots
  }
  if (typeof data.weather === "string" && WEATHERS.has(data.weather.toUpperCase())) place.weather = data.weather.toUpperCase() as Weather
  return Object.keys(place).length > 0 ? place : null
}

export function samePlace(a: Place | null, b: Place | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.biome === b.biome && a.dayTime === b.dayTime && a.weather === b.weather && (a.timeSlots ?? []).join() === (b.timeSlots ?? []).join()
}

/** The weather word to say, or null: clear weather is the default and is not worth the room. */
export function weatherWord(weather: Weather | undefined): "rain" | "storm" | null {
  return weather === "RAIN" ? "rain" : weather === "STORM" ? "storm" : null
}

/**
 * The Hábitats page for the biome the player stands in: the biome id when the list of pages has it,
 * null otherwise. The mod sends the same resource locations the biome list uses.
 */
export function biomePageId(biome: string | undefined, pages: ReadonlySet<string> | null | undefined): string | null {
  if (!biome || !pages) return null
  const id = normalizeBiomeKey(biome)
  return pages.has(id) ? id : null
}

/** True when the biome the player is in is this biome row/page. */
export function isHere(place: Place | null | undefined, biomeId: string): boolean {
  return Boolean(place?.biome) && normalizeBiomeKey(place!.biome!) === biomeId.toLowerCase()
}

/** The Hábitats page of a biome. A slash in the id (`terralith:cave/fungal_caves`) stays a path separator; each segment is encoded. */
export function biomeHref(id: string): string {
  return `/smartrotom/pokedex/localizacion/${id.split("/").map(encodeURIComponent).join("/")}`
}
