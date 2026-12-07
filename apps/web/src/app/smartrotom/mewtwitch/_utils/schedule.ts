import type { TwitchScheduleSegment } from "../types"

/**
 * Pure schedule rules for the channel page (D-45). No React, no copy: the
 * screen turns `days` and `time` into words in the viewer's locale.
 */

export interface UsualSlot {
  /** Weekdays, 0 = Sunday ... 6 = Saturday, ascending, in the zone used. */
  days: number[]
  /** Local start time, "HH:mm". */
  time: string
}

export function isCanceled(segment: TwitchScheduleSegment): boolean {
  return !!segment.canceled_until
}

/** The first segment that was not canceled, in the order Helix sent them (soonest first). */
export function nextSegment(segments: TwitchScheduleSegment[]): TwitchScheduleSegment | null {
  return segments.find((s) => !isCanceled(s)) ?? null
}

const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

function localParts(iso: string, timeZone?: string): { day: number; time: string } | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat("en", {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  const day = WEEKDAY[get("weekday")]
  if (day === undefined) return null
  return { day, time: `${get("hour")}:${get("minute")}` }
}

/**
 * The slot a channel usually streams in: two or more recurring, non-canceled
 * segments that start at the same local time. With several such times the one
 * shared by the most segments wins (the earlier time on a tie). `null` when
 * nothing repeats, so the screen shows no sentence.
 */
export function usualSlot(segments: TwitchScheduleSegment[], timeZone?: string): UsualSlot | null {
  const byTime = new Map<string, Set<number>>()
  const counts = new Map<string, number>()
  for (const s of segments) {
    if (!s.is_recurring || isCanceled(s)) continue
    const p = localParts(s.start_time, timeZone)
    if (!p) continue
    counts.set(p.time, (counts.get(p.time) ?? 0) + 1)
    const days = byTime.get(p.time) ?? new Set<number>()
    days.add(p.day)
    byTime.set(p.time, days)
  }
  let best: string | null = null
  for (const [time, n] of counts) {
    if (n < 2) continue
    if (best === null || n > (counts.get(best) ?? 0) || (n === (counts.get(best) ?? 0) && time < best)) best = time
  }
  if (best === null) return null
  return { days: [...(byTime.get(best) ?? [])].sort((a, b) => a - b), time: best }
}
