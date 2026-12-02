import type { Registry } from "@/types/pokedex"

/**
 * Capture activity derived from the player's dex registries.
 *
 * Only `caughtAt` is a capture. `seenAt` alone is a sighting and is always kept
 * in its own, separately labelled series — mixing them is what made the old
 * streak card report "20 captures this week" with nothing caught.
 *
 * The home page asks the registries endpoint for the last REGISTRY_WINDOW_DAYS
 * days, capped at REGISTRY_LIMIT rows. Counts are exact inside that window; the
 * `truncated` guards only fire when the cap is hit (week) or when the streak
 * reaches the start of the window (streak shows "90+").
 */
export const REGISTRY_WINDOW_DAYS = 90
export const REGISTRY_LIMIT = 500

/** Query for the registries read the home page shares. */
export function registriesWindow(now = Date.now()) {
  return { since: new Date(addDays(now, -REGISTRY_WINDOW_DAYS)).toISOString(), limit: REGISTRY_LIMIT }
}

export type RegistryRow = Registry & { pokemonName?: string }

const time = (value?: string | null) => {
  if (!value) return null
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

/** Local calendar day, `YYYY-MM-DD`. */
export function dayKey(ms: number | Date): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function addDays(ms: number, n: number): number {
  const d = new Date(ms)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

/** Earliest activity of any kind in the page — the edge of what we can see. */
function oldestActivity(rows: readonly RegistryRow[]): number | null {
  let oldest: number | null = null
  for (const r of rows) {
    for (const t of [time(r.caughtAt), time(r.seenAt)]) {
      if (t !== null && (oldest === null || t < oldest)) oldest = t
    }
  }
  return oldest
}

const isFull = (rows: readonly RegistryRow[]) => rows.length >= REGISTRY_LIMIT

export type WeekDay = { start: number; caught: number; seen: number }
export type WeekActivity = { days: WeekDay[]; caught: number; seen: number; truncated: boolean }

/** Monday-to-Sunday captures and sightings (seen, never caught) for the current week. */
export function weekActivity(rows: readonly RegistryRow[], now = Date.now()): WeekActivity {
  const today = startOfDay(now)
  const weekday = (new Date(today).getDay() + 6) % 7 // Monday = 0
  const monday = addDays(today, -weekday)
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => ({ start: addDays(monday, i), caught: 0, seen: 0 }))
  const slot = (ms: number) => {
    if (ms < monday) return null
    const i = days.findIndex((d, k) => ms >= d.start && (k === 6 || ms < days[k + 1].start))
    return i === -1 ? null : days[i]
  }
  for (const r of rows) {
    const caughtAt = time(r.caughtAt)
    const seenAt = time(r.seenAt)
    if (caughtAt !== null) {
      const d = slot(caughtAt)
      if (d) d.caught++
    } else if (seenAt !== null) {
      const d = slot(seenAt)
      if (d) d.seen++
    }
  }
  const oldest = oldestActivity(rows)
  return {
    days,
    caught: days.reduce((n, d) => n + d.caught, 0),
    seen: days.reduce((n, d) => n + d.seen, 0),
    truncated: isFull(rows) && oldest !== null && oldest >= monday,
  }
}

/**
 * Consecutive days with at least one capture, ending today — or yesterday, so the
 * streak survives until the player has had a chance to play today.
 */
export function captureStreak(rows: readonly RegistryRow[], now = Date.now()): { days: number; truncated: boolean; today: boolean } {
  const days = new Set<string>()
  for (const r of rows) {
    const t = time(r.caughtAt)
    if (t !== null) days.add(dayKey(t))
  }
  let cursor = startOfDay(now)
  const today = days.has(dayKey(cursor))
  if (!today) cursor = addDays(cursor, -1)
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor = addDays(cursor, -1)
  }
  const oldest = oldestActivity(rows)
  // The run reaches the start of the requested window, or the oldest row of a
  // capped page: it may continue past what we were given.
  const windowStart = addDays(startOfDay(now), -REGISTRY_WINDOW_DAYS)
  const atWindow = streak > 0 && cursor <= windowStart
  const truncated = atWindow || (streak > 0 && isFull(rows) && oldest !== null && oldest >= cursor)
  return { days: atWindow ? Math.min(streak, REGISTRY_WINDOW_DAYS) : streak, truncated, today }
}

export type TimelineVariant = { form: string; palette: string }
export type TimelineRow = { dex: number; name?: string; latest: number; variants: TimelineVariant[]; shiny: boolean }
export type TimelineDay = { key: string; start: number; rows: TimelineRow[] }

/**
 * Captures grouped by local day, newest first. Several forms of one species caught
 * the same day collapse into one row that lists them as chips.
 */
export function captureTimeline(rows: readonly RegistryRow[]): TimelineDay[] {
  const caught = rows
    .map((r) => ({ r, at: time(r.caughtAt) }))
    .filter((x): x is { r: RegistryRow; at: number } => x.at !== null)
    .sort((a, b) => b.at - a.at)

  const days: TimelineDay[] = []
  for (const { r, at } of caught) {
    const key = dayKey(at)
    let day = days.find((d) => d.key === key)
    if (!day) {
      day = { key, start: startOfDay(at), rows: [] }
      days.push(day)
    }
    let row = day.rows.find((x) => x.dex === r.pokemonId)
    if (!row) {
      row = { dex: r.pokemonId, name: r.pokemonName, latest: at, variants: [], shiny: false }
      day.rows.push(row)
    }
    const form = r.formId || "base"
    const palette = r.paletteId || "none"
    if (!row.variants.some((v) => v.form === form && v.palette === palette)) row.variants.push({ form, palette })
    if (palette === "shiny") row.shiny = true
  }
  return days
}

export { startOfDay, addDays }
