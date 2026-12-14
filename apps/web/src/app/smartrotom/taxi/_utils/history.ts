import type { TaxiTripView } from "@boffmedia/shared"
import type { Msg } from "./ticket"

/**
 * Mis viajes, as data. Everything here is pure: the trips come from `GET /taxi/trips/me`
 * (newest first, already uncapped) and the stops from the world, and these functions turn
 * them into the readout, the visited list and the dates — keys and numbers, never copy.
 */

/** The slice of a stop these helpers need. */
interface StopLike {
  id: string
}

export interface TripStats {
  count: number
  /** Blocks, summed over every trip. */
  distance: number
  /** Yen, summed over what was actually charged. */
  spent: number
  /** Distinct stops visited that still exist. */
  visited: number
  /** Stops in the world. */
  total: number
  /** When the oldest trip was taken, or null with none. */
  since: number | null
}

const at = (trip: Pick<TaxiTripView, "createdAt">) => {
  const ts = new Date(trip.createdAt).getTime()
  return Number.isFinite(ts) ? ts : 0
}

/** Stop ids the player has been to, from their trips. A deleted stop still counts as visited here. */
export function visitedIds(trips: Pick<TaxiTripView, "stopId">[]): Set<string> {
  return new Set(trips.map((t) => t.stopId))
}

/** The stops the player has not been to, in the order given. */
export function missingStops<S extends StopLike>(trips: Pick<TaxiTripView, "stopId">[], stops: S[]): S[] {
  const seen = visitedIds(trips)
  return stops.filter((s) => !seen.has(s.id))
}

export function stats(trips: TaxiTripView[], stops: StopLike[]): TripStats {
  const seen = visitedIds(trips)
  const oldest = trips.reduce<number | null>((min, t) => {
    const ts = at(t)
    return min == null || ts < min ? ts : min
  }, null)
  return {
    count: trips.length,
    distance: trips.reduce((sum, t) => sum + t.distance, 0),
    spent: trips.reduce((sum, t) => sum + t.charged, 0),
    // Counted against the stops that exist, so a stop an admin deleted cannot read «9 de 8».
    visited: stops.filter((s) => seen.has(s.id)).length,
    total: stops.length,
    since: oldest,
  }
}

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Under this, a trip reads «ahora mismo». */
const NOW_WINDOW = 30 * 60_000

/**
 * How long ago, as a `taxi.dates.*` message: ahora mismo / hace N h / ayer / hace N días.
 * «Ayer» is the calendar day before `now` in the viewer's time zone, so a trip at 23:50 reads
 * «ayer» at 00:10 and not «hace 0 h».
 */
export function relativeDate(ts: number, now: number): Msg {
  const diff = Math.max(0, now - ts)
  if (diff < NOW_WINDOW) return { key: "dates.now" }
  if (diff < DAY) return { key: "dates.hours", values: { n: Math.max(1, Math.round(diff / HOUR)) } }

  const startOfDay = (t: number) => {
    const d = new Date(t)
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }
  const calendarDays = Math.round((startOfDay(now) - startOfDay(ts)) / DAY)
  if (calendarDays <= 1) return { key: "dates.yesterday" }
  return { key: "dates.days", values: { n: calendarDays } }
}

/** «8 dic · 20:15» in the viewer's locale. */
export function absoluteDate(ts: number, locale: string): string {
  const d = new Date(ts)
  const date = d.toLocaleDateString(locale, { day: "numeric", month: "short" })
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false })
  return `${date} · ${time}`
}

/** A trip the Bonotaxi covered in full: it reads «Gratis», not «0 ¥». */
export function isFreeRide(trip: Pick<TaxiTripView, "kind" | "charged">): boolean {
  return trip.kind === "free" && trip.charged === 0
}

/** A trip the player was taken on, paid by somebody else: charged 0, `fullFare` is that trip's fare. */
export function isGuest(trip: Pick<TaxiTripView, "kind">): boolean {
  return trip.kind === "guest"
}

/**
 * What the Bonotaxi took off a trip (only a `free` trip has one); 0 for every other kind.
 * A free GROUP trip also charged its riders' share, so there `fullFare - charged` is not the
 * discount: pass the card's cap and it is read as the base fare up to that cap.
 */
export function bonotaxiDiscount(trip: Pick<TaxiTripView, "kind" | "fullFare" | "charged" | "riders">, cap?: number): number {
  if (trip.kind !== "free") return 0
  if (trip.riders > 0 && cap != null) return Math.min(trip.fullFare, cap)
  return Math.max(0, trip.fullFare - trip.charged)
}

/** What a group trip's riders added to the fare, read off what was charged; 0 for a solo trip. */
export function ridersSurcharge(trip: Pick<TaxiTripView, "kind" | "fullFare" | "charged" | "riders">, cap?: number): number {
  if (trip.riders <= 0 || (trip.kind !== "paid" && trip.kind !== "free")) return 0
  return Math.max(0, trip.charged - trip.fullFare + bonotaxiDiscount(trip, cap))
}

/** The riders' share as a whole percentage of the base fare, derived from what was charged. */
export function ridersPercent(trip: Pick<TaxiTripView, "kind" | "fullFare" | "charged" | "riders">, cap?: number): number {
  if (trip.riders <= 0 || trip.fullFare <= 0) return 0
  return Math.round((100 * ridersSurcharge(trip, cap)) / (trip.riders * trip.fullFare))
}

/** The last `n` distinct destinations, newest first. `trips` is already newest-first. */
export function recentStopIds(trips: Pick<TaxiTripView, "stopId">[], n: number): string[] {
  const seen: string[] = []
  for (const trip of trips) {
    if (!seen.includes(trip.stopId)) seen.push(trip.stopId)
    if (seen.length >= n) break
  }
  return seen
}

/**
 * The visited-stops mini map: maps world X/Z to 0-100 percentages of a square that frames every
 * stop with a margin, so the pins and the landmass drawn under them share one projection.
 * `null` when there are no stops to frame.
 */
export function miniProjection(points: { x: number; z: number }[]): { x: (v: number) => number; z: (v: number) => number } | null {
  if (points.length === 0) return null
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const z0 = Math.min(...zs)
  const z1 = Math.max(...zs)
  // A single stop, or stops in a line, still need a frame with some air around them.
  const side = Math.max(x1 - x0, z1 - z0, 100) * 1.3
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  return { x: (v) => 50 + ((v - cx) / side) * 100, z: (v) => 50 + ((v - cz) / side) * 100 }
}
