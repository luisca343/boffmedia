import type { TaxiStop } from "@boffmedia/shared"
import { countdown } from "./format"
import { distance } from "./geo"
import type { Msg } from "./ticket"

/** The slice of a Gobierno event (`GET /gobierno/eventos`) that Taxi reads. */
export interface HuntSource {
  id: number
  title: string
  type: string
  coordsX?: number | null
  coordsZ?: number | null
  radius?: number | null
  closesAt?: string | null
}

/** A live hunt attached to the stop nearest to its centre. */
export interface StopEvent {
  id: number
  title: string
  type: "caza"
  stopId: string
  /** Blocks from the stop to the hunt's centre, rounded. */
  distance: number
  x: number
  z: number
  /** The zone's radius in blocks; null while the Alcalde has not set one (no circle is drawn). */
  radius: number | null
  /** Whole minutes until it closes, at least 1; null when the event carries no end. */
  minutesLeft: number | null
}

const MINUTE_MS = 60_000

/**
 * Hunts that have a place, attached to their nearest stop. Events without coordinates are out
 * (there is nowhere to put them) and so is one whose end has passed. The result is ordered by
 * what closes first; one with no end goes last.
 */
export function attachEvents(events: HuntSource[], stops: Pick<TaxiStop, "id" | "x" | "z">[], now: number): StopEvent[] {
  if (stops.length === 0) return []
  const out: StopEvent[] = []
  for (const e of events) {
    if (e.type !== "caza" || e.coordsX == null || e.coordsZ == null) continue
    const closes = e.closesAt ? Date.parse(e.closesAt) : NaN
    const hasEnd = Number.isFinite(closes)
    // Owner 2026-12-12: only events with a place AND an end date reach Taxi.
    if (!hasEnd || closes <= now) continue
    let best = stops[0]
    let bestD = Infinity
    for (const s of stops) {
      const d = distance(s.x, s.z, e.coordsX, e.coordsZ)
      if (d < bestD) {
        bestD = d
        best = s
      }
    }
    out.push({
      id: e.id,
      title: e.title,
      type: "caza",
      stopId: best.id,
      distance: Math.round(bestD),
      x: e.coordsX,
      z: e.coordsZ,
      radius: e.radius != null && e.radius > 0 ? e.radius : null,
      minutesLeft: hasEnd ? Math.max(1, Math.ceil((closes - now) / MINUTE_MS)) : null,
    })
  }
  return out.sort((a, b) => (a.minutesLeft ?? Infinity) - (b.minutesLeft ?? Infinity) || a.id - b.id)
}

/** «termina en 2 h 10 m» / «termina ya» as a message; null when the event has no end. */
export function endsMsg(minutesLeft: number | null): Msg | null {
  if (minutesLeft == null) return null
  const c = countdown(minutesLeft)
  if (c.key === "endingNow") return { key: "countdown.endingNow" }
  return { key: "events.endsIn", values: { when: { key: `countdown.${c.key}`, values: c.values } } }
}
