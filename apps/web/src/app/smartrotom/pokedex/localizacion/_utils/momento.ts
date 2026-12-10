/**
 * The Momento filter of a biome page (RF-43). A roster row carries the union of the time slots of the
 * spawn rules merged into it; an empty or absent list means «any time». Nothing here says what time it
 * is in the game: the filter only answers «can it appear in this part of the day».
 */

export const MOMENTOS = ["all", "morning", "day", "dusk", "night"] as const
export type Momento = (typeof MOMENTOS)[number]

/** The game's time slots that belong to each part of the day. */
const SLOTS: Record<Exclude<Momento, "all">, readonly string[]> = {
  morning: ["MORNING", "DAWN"],
  day: ["DAY", "MIDDAY", "AFTERNOON"],
  dusk: ["DUSK"],
  night: ["NIGHT", "MIDNIGHT"],
}

/** `?momento=` read from the address: an unknown or missing value is Todo, never an error. */
export function parseMomento(raw: string | null | undefined): Momento {
  return (MOMENTOS as readonly string[]).includes(raw ?? "") ? (raw as Momento) : "all"
}

/** The value written back to the address; Todo leaves the parameter out. */
export function momentoParam(momento: Momento): string | null {
  return momento === "all" ? null : momento
}

/** Whether a row can appear in the chosen part of the day. No times = any time. */
export function matchesMoment(times: readonly string[] | null | undefined, momento: Momento): boolean {
  if (momento === "all") return true
  if (!times || times.length === 0) return true
  const slots = SLOTS[momento]
  return times.some((time) => slots.includes(time.toUpperCase()))
}

/** True when at least one row carries times: an old API answers without them and shows no control. */
export function anyTimes(rows: Iterable<{ times?: readonly string[] | null }>): boolean {
  for (const row of rows) if (row.times && row.times.length > 0) return true
  return false
}
