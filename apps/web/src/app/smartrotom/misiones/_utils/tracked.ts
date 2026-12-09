/**
 * The quests pinned to En ruta (A4): up to three ids in `misiones:tracked`, a JSON
 * array. Pure functions over a Storage-like object so the rules can be tested without a
 * browser. The key predates the list: it used to hold one bare id, which `readTracked`
 * still understands and rewrites.
 */

export const TRACKED_KEY = "misiones:tracked"
export const MAX_TRACKED = 3

/** The slice of `Storage` this module touches; `localStorage` and a test double both fit. */
export interface TrackedStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** Whole, positive ids only, once each: anything else in the stored value is noise. */
function cleanIds(values: unknown[]): number[] {
  const seen = new Set<number>()
  for (const value of values) {
    if (typeof value === "number" && Number.isInteger(value) && value > 0) seen.add(value)
  }
  return [...seen]
}

/** What a stored string means: an array, a legacy bare number, or nothing usable. */
export function parseTracked(raw: string | null): { ids: number[]; legacy: boolean } {
  if (raw == null || raw.trim() === "") return { ids: [], legacy: false }
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { ids: [], legacy: false }
  }
  if (Array.isArray(value)) return { ids: cleanIds(value), legacy: false }
  if (typeof value === "number") return { ids: cleanIds([value]), legacy: true }
  return { ids: [], legacy: false }
}

/** Only the ids the data still has, in the order the player pinned them. */
export function keepKnown(ids: readonly number[], known: Iterable<number>): number[] {
  const have = new Set(known)
  return ids.filter((id) => have.has(id))
}

/**
 * The player's pinned ids. A legacy single id is rewritten as `[n]` on the spot (B-79).
 * Pass `known` once the quests are read to drop ids the data no longer has (B-79 / A4);
 * before that, leave it out so a slow read never wipes the pins.
 */
export function readTracked(storage: TrackedStorage | null, known?: Iterable<number>): number[] {
  if (!storage) return []
  let raw: string | null = null
  try {
    raw = storage.getItem(TRACKED_KEY)
  } catch {
    return []
  }
  const { ids: parsed, legacy } = parseTracked(raw)
  // Unknown ids go before the cap, so a stale id never costs a live one its slot.
  const ids = (known ? keepKnown(parsed, known) : parsed).slice(0, MAX_TRACKED)
  if (legacy) writeTracked(storage, ids)
  return ids
}

/** Saves the list; a storage that refuses (private mode, full) is not an error for the board. */
export function writeTracked(storage: TrackedStorage | null, ids: readonly number[]): void {
  if (!storage) return
  try {
    storage.setItem(TRACKED_KEY, JSON.stringify(cleanIds([...ids]).slice(0, MAX_TRACKED)))
  } catch {
    /* noop */
  }
}

export type PinResult =
  | { kind: "pinned"; ids: number[] }
  /** Already pinned: nothing to do. */
  | { kind: "same"; ids: number[] }
  /** Three are pinned: the player must pick one to replace. */
  | { kind: "full"; ids: number[] }

export function pin(ids: readonly number[], id: number): PinResult {
  if (ids.includes(id)) return { kind: "same", ids: [...ids] }
  if (ids.length >= MAX_TRACKED) return { kind: "full", ids: [...ids] }
  return { kind: "pinned", ids: [...ids, id] }
}

export function unpin(ids: readonly number[], id: number): number[] {
  return ids.filter((existing) => existing !== id)
}

/** The new quest takes the replaced one's place, so the order the player set is kept. */
export function replace(ids: readonly number[], out: number, incoming: number): number[] {
  if (!ids.includes(out) || ids.includes(incoming)) return [...ids]
  return ids.map((id) => (id === out ? incoming : id))
}
