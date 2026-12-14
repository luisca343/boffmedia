import type { useTranslations } from "next-intl"
import type { TaxiTripView, UserAchievement } from "@boffmedia/shared"
import type { TravelStamp } from "../_types"

export type { TravelStamp } from "../_types"

/**
 * A stamp's shape and tilt are hashed from its id, never randomised.
 *
 * A random tilt would be re-rolled on every render, and a stamp that moves when the page
 * re-paints is not ink on paper — it is an animation. Hashing the id means the same stamp
 * sits at the same angle forever, on every device, without storing anything.
 */
function hash(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const SHAPES: TravelStamp["shape"][] = ["circle", "oval", "rect"]

function shapeOf(id: string): TravelStamp["shape"] {
  return SHAPES[hash(id) % SHAPES.length]
}

/** −10°…+10°, the range a hand-pressed stamp actually lands in. */
function rotOf(id: string): number {
  return ((hash(id) >>> 8) % 21) - 10
}

/** Categories arrive with accents and mixed case; compare on a folded form, not on the raw string. */
function fold(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
}

function kindOf(achievement: UserAchievement): TravelStamp["kind"] {
  const category = fold(achievement.category)
  if (category === "gimnasios") return "gimnasio"
  if (category === "ligas" || category === "frente batalla") return "liga"
  return "evento"
}

function subOf(
  achievement: UserAchievement,
  kind: TravelStamp["kind"],
  t: ReturnType<typeof useTranslations>,
): string {
  const sub = (achievement.subcategory ?? "").trim().toUpperCase()
  if (kind === "gimnasio") return sub ? t("bitacora.stamp.gymWithSub", { sub }) : t("bitacora.stamp.gymBare")
  if (kind === "liga") return sub ? t("bitacora.stamp.leagueWithSub", { sub }) : t("bitacora.stamp.leagueChampion")
  const category = (achievement.category ?? "").trim().toUpperCase()
  return sub ? `${category} · ${sub}` : category
}

function iso(value: string | null | undefined): string | null {
  if (!value) return null
  const ts = new Date(value).getTime()
  return Number.isFinite(ts) ? new Date(ts).toISOString() : null
}

/**
 * The Bitácora, recovered from what the trainer actually did, OLDEST FIRST.
 *
 * `trips` is optional: with no trips (a failed read, or a visitor) the stamps are the
 * achievements alone.
 *
 * Two real sources, and nothing else: a completed achievement (they stood in that gym) and
 * a taxi trip (they travelled to that stop). The trips are the Taxi's own history
 * (`GET /taxi/trips/me`), free, legacy and guest ones included — a free ride or a ride somebody else paid for (guest) leaves no ledger row of the player's own,
 * so the ledger could not stamp it.
 */
export function stampsFromHistory(
  achievements: UserAchievement[] = [],
  trips: TaxiTripView[] | null = [],
  t: ReturnType<typeof useTranslations>,
): TravelStamp[] {
  const stamps: TravelStamp[] = []

  for (const achievement of achievements) {
    // `completed` is 0/1 from the API, not a boolean.
    if (!achievement.completed) continue
    // A stamp is a dated entry. Without a date there is nothing to ink, so it is not a stamp.
    const date = iso(achievement.completedAt)
    if (!date) continue

    const kind = kindOf(achievement)
    const id = `logro:${achievement.id}`
    stamps.push({
      id,
      place: (achievement.name ?? "").trim().toUpperCase(),
      sub: subOf(achievement, kind, t),
      date,
      kind,
      ref: achievement.id,
      shape: shapeOf(id),
      rot: rotOf(id),
      ...(kind === "liga" ? { gold: true } : {}),
    })
  }

  // A passport stamps an ENTRY, not every commute: the same stop reached fifty times is
  // one stamp, dated the first time the trainer arrived.
  const arrivals = new Map<string, { ts: number; fare: number }>()
  for (const trip of trips ?? []) {
    const ts = new Date(trip.createdAt).getTime()
    const first = arrivals.get(trip.stopId)
    // The slip prints what the first arrival cost: what was charged, 0 for a free ride.
    if (first === undefined || ts < first.ts) arrivals.set(trip.stopId, { ts, fare: trip.charged })
  }

  for (const [stopId, { ts, fare }] of arrivals) {
    // A trip with no usable date has nothing to ink: stamping NaN or 0 would put a 1970 entry
    // onto the page.
    if (!Number.isFinite(ts) || ts <= 0) continue
    const date = new Date(ts).toISOString()
    const id = `viaje:${stopId}`
    stamps.push({
      id,
      place: stopId.trim().toUpperCase(),
      sub: t("bitacora.stamp.visado"),
      date,
      kind: "viaje",
      fare,
      shape: shapeOf(id),
      rot: rotOf(id),
    })
  }

  return stamps.sort((a, b) => a.date.localeCompare(b.date))
}
