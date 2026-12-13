import type { Evento, EventoWeights, PlayerRef } from "../_types"
import type { Tone } from "../_components/boletin"

// Shared by Sede › Eventos and Despacho › Publicar so the two never disagree about where an event stands.

/** The server stores only upcoming | live | closed; the rest is read off the rating window. */
export type EventoPhase = "upcoming" | "building" | "rating" | "tally" | "live" | "closed"

const at = (iso: string | null | undefined): number | null => {
  if (!iso) return null
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? null : ms
}

/**
 * Where an event stands. A build challenge is in `rating` exactly between ratingOpensAt and
 * ratingClosesAt (a window that never opened is closed; one with no close stays open), in `tally`
 * once the window ended and the Alcalde has not closed the event yet.
 */
export function phaseOf(e: Pick<Evento, "type" | "status" | "ratingOpensAt" | "ratingClosesAt">, now: number = Date.now()): EventoPhase {
  if (e.status === "closed") return "closed"
  if (e.type === "construccion") {
    const opens = at(e.ratingOpensAt)
    const closes = at(e.ratingClosesAt)
    if (opens !== null && now >= opens) return closes !== null && now > closes ? "tally" : "rating"
    return e.status === "live" ? "building" : "upcoming"
  }
  return e.status === "live" ? "live" : "upcoming"
}

export const PHASE_TONE: Record<EventoPhase, Tone> = {
  upcoming: "neu",
  building: "live",
  rating: "pend",
  tally: "pend",
  live: "live",
  closed: "neu",
}

/** Open for the citizen to act on: rate an obra or register a capture. */
export const isOpenPhase = (p: EventoPhase) => p === "rating" || p === "live"

/** Events still going first (open, then the rest), the closed ones last, newest first inside each. */
export function sortEventos(items: Evento[]): Evento[] {
  const rank = (e: Evento) => {
    const p = phaseOf(e)
    return p === "closed" ? 2 : isOpenPhase(p) ? 0 : 1
  }
  return [...items].sort((a, b) => rank(a) - rank(b) || (Date.parse(b.createdAt as unknown as string) || 0) - (Date.parse(a.createdAt as unknown as string) || 0))
}

/** The date an event is waiting for: the end of the window it is in. */
export function relevantDate(e: Evento): string | null {
  if (e.type === "construccion") return phaseOf(e) === "rating" ? e.ratingClosesAt : e.buildClosedAt
  return e.closesAt
}

// ─── Hunt weights ────────────────────────────────────────────────────────────

export const WEIGHT_KEYS = ["tamano", "ivs", "shiny", "nivel", "especie"] as const satisfies readonly (keyof EventoWeights)[]

export const weightsSum = (w: Partial<Record<keyof EventoWeights, number>>): number => WEIGHT_KEYS.reduce((sum, k) => sum + (w[k] ?? 0), 0)

/** A whole number from a field's text, or null when it is not one. */
export const wholeNumber = (text: string): number | null => (/^\d{1,3}$/.test(text.trim()) ? Number(text.trim()) : null)

// ─── Hunt species ────────────────────────────────────────────────────────────

/**
 * The rarity tiers a hunt's species table stores, with the points each is worth by default. They are
 * DATA, not copy: the exact strings earlier hunts were saved with (\u00e1 / \u00f3 spelled as escapes so the
 * hardcoded-Spanish scan does not read them as screen text).
 */
export const RARITY_TIERS = ["com\u00fan", "poco com\u00fan", "rara", "muy rara", "legendaria zonal"] as const
export const RARITY_PTS: Record<string, number> = { "com\u00fan": 4, "poco com\u00fan": 8, rara: 13, "muy rara": 19, "legendaria zonal": 25 }

/** A whole number (negative allowed, for coordinates) from a field's text, or null when it is not one. */
export const signedWhole = (text: string): number | null => (/^-?\d{1,7}$/.test(text.trim()) ? Number(text.trim()) : null)

/** «X 120 · Z -40 · radio 80», or null when the Alcalde set no coordinates. */
export function zoneArea(e: Pick<Evento, "coordsX" | "coordsZ" | "radius">, radiusLabel: string): string | null {
  const parts = [e.coordsX != null && `X ${e.coordsX}`, e.coordsZ != null && `Z ${e.coordsZ}`, e.radius != null && `${radiusLabel} ${e.radius}`].filter(Boolean)
  return parts.length > 0 ? parts.join(" · ") : null
}

// ─── Obras and captures (the wire shapes the Eventos screens read) ────────────

/** The average of the three criteria, 0-10 with one decimal; null while nobody has rated. */
export function obraScore(o: { diseno: number; ambicion: number; fidelidad: number; votes: number }): number | null {
  if (o.votes <= 0) return null
  return Math.round(((o.diseno + o.ambicion + o.fidelidad) / 3) * 10) / 10
}

export type Captura = {
  id: number
  eventoId: number
  player: PlayerRef
  species: string
  level: number
  ivsTotal: number
  shiny: boolean
  size: number | null
  score: number
  createdAt: string
}

/** While a hunt is live only the two counters are public; rows arrive once it closes. */
export type CapturasResponse = {
  blind: boolean
  participants?: number
  capturasRegistradas?: number
  items?: Captura[]
  total?: number
}

export type PagedList<T> = { items: T[]; total: number }
