import type { TaxiStop } from "@boffmedia/shared"
import type { EnrichedStop, Position, TaxiConfig } from "../_types"
import type { StopEvent } from "./events"
import { priceFor } from "./fare"
import { bearing, compassKey, distance, placeName } from "./geo"

/** A stop's id as a label (`mercado_bidkea` → `Mercado Bidkea`). */
export const stopName = placeName

/** Standing within this many blocks of a stop counts as being there. */
export const HERE_RADIUS = 8

/** Words that name a kind of place, not the place — a code made of them tells nothing. */
const GENERIC = /^(pueblo|puerto|mercado|estacion|granja|faro|bosque|claro|cumbre|refugio|valle|arena|isla|liga|ciudad|plaza|de|del|la|el)$/

/** Letters and digits only, upper case — so a stray accent or symbol cannot reach a plate. */
const clean = (w: string) => w.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()

/**
 * Three-letter plate codes. Deterministic: ids are sorted first, so the same set of stops
 * gets the same codes whatever order the API returns them in, and a code never moves
 * because another stop was added after it alphabetically — it can only shift when two
 * ids compete for the same letters.
 *
 * A stop takes the first three letters of its first non-generic word, then of its later
 * words, then of the id; the first candidate nobody holds wins, and a last resort of
 * prefix + digit keeps codes unique.
 */
export function stopCodes(ids: string[]): Record<string, string> {
  const used = new Set<string>()
  const out: Record<string, string> = {}
  for (const id of [...ids].sort()) {
    const words = id.split(/[_\-\s]+/).filter(Boolean)
    const candidates = words.filter((w) => !GENERIC.test(w.toLowerCase())).concat(words)
    let code = ""
    for (const w of candidates) {
      const c = clean(w).slice(0, 3)
      if (c.length >= 2 && !used.has(c)) {
        code = c
        break
      }
    }
    if (!code) {
      const prefix = (clean(id).slice(0, 2) || "XX").padEnd(2, "X")
      for (let n = 0; ; n++) {
        const c = n === 0 ? clean(id).slice(0, 3) || prefix : prefix + n
        if (c && !used.has(c)) {
          code = c
          break
        }
      }
    }
    used.add(code)
    out[id] = code
  }
  return out
}

/**
 * Every stop, named, coded and — when the origin is known — priced and oriented against
 * it. With no origin there is no distance, no price and no bearing: the list still shows
 * the stops, and nothing is ever priced from a position that was not read.
 *
 * `regionOf` is the precomputed stop → region label map (the polygon test is the
 * expensive part and does not depend on the origin).
 */
export function enrichStops(
  stops: TaxiStop[],
  origin: Position | null,
  regionOf: Record<string, string | undefined>,
  cfg: TaxiConfig | null,
  balance: number | null,
  codesOverride?: Record<string, string>,
): EnrichedStop[] {
  const codes = codesOverride ?? stopCodes(stops.map((s) => s.id))
  return stops.map((stop) => {
    const base = { ...stop, name: stopName(stop.id), code: codes[stop.id], region: regionOf[stop.id] }
    if (!origin) return { ...base, here: false, unaffordable: false }
    const dist = Math.round(distance(origin.x, origin.z, stop.x, stop.z))
    const deg = bearing(origin.x, origin.z, stop.x, stop.z)
    const here = dist <= HERE_RADIUS
    const price = cfg ? priceFor(dist, cfg) : undefined
    return {
      ...base,
      dist,
      price,
      bearing: Math.round(deg),
      compass: compassKey(deg),
      here,
      unaffordable: !here && balance != null && price != null && price > balance,
    }
  })
}

/** Marks each stop that has a hunt beside it; `events` comes ordered, so the first one per stop is the one closing first. */
export function withEvents(stops: EnrichedStop[], events: StopEvent[]): EnrichedStop[] {
  if (events.length === 0) return stops
  const byStop = new Map<string, StopEvent>()
  for (const e of events) if (!byStop.has(e.stopId)) byStop.set(e.stopId, e)
  return stops.map((s) => (byStop.has(s.id) ? { ...s, event: byStop.get(s.id) } : s))
}

export type StopFilter = string // "all" | "reach" | a region label
export type StopSort = "near" | "far" | "az"

export const FILTER_ALL = "all"
export const FILTER_REACH = "reach"

/** Search, filter and sort — the order the rail shows. */
export function filterStops(opts: {
  stops: EnrichedStop[]
  query: string
  filter: StopFilter
  sort: StopSort
}): EnrichedStop[] {
  const q = opts.query.trim().toLowerCase()
  const byName = (a: EnrichedStop, b: EnrichedStop) => a.name.localeCompare(b.name, "es")
  return opts.stops
    .filter((s) => opts.filter === FILTER_ALL || (opts.filter === FILTER_REACH ? !s.unaffordable : s.region === opts.filter))
    .filter((s) => !q || `${s.name} ${s.id} ${s.region ?? ""} ${s.code}`.toLowerCase().includes(q))
    .sort((a, b) => {
      if (opts.sort === "az") return byName(a, b)
      const da = a.dist ?? 0
      const db = b.dist ?? 0
      if (opts.sort === "far") return db - da || byName(a, b)
      return da - db || byName(a, b)
    })
}

/** How many stops stand in each region, regions sorted by name. */
export function regionCounts(stops: EnrichedStop[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const s of stops) if (s.region) counts.set(s.region, (counts.get(s.region) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"))
}
