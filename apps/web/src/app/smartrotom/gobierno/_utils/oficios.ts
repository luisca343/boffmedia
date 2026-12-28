import type { Oficio } from "../_types"

/** The game server compares its list every five minutes. Past this, it has stopped saying anything. */
export const STALE_AFTER_MS = 15 * 60 * 1000

export type OficioState = "waiting" | "never" | "stale" | "same"

/** What can be said about the game server's list: a change waits, it never compared, it went quiet, or both match. */
export function oficioState(oficio: Pick<Oficio, "pending" | "checkedAt">, now: number): OficioState {
  if (oficio.pending > 0) return "waiting"
  if (!oficio.checkedAt) return "never"
  return now - new Date(oficio.checkedAt).getTime() > STALE_AFTER_MS ? "stale" : "same"
}

export const isSameDay = (iso: string, now: number): boolean => new Date(iso).toDateString() === new Date(now).toDateString()
