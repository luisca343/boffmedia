/**
 * Groups the history by calendar day (Tube-Library: Hoy, Ayer, then the date).
 * Pure: `now` comes from the caller so the grouping is testable. Days are the
 * viewer's own (local time), because "Hoy" means their today.
 */

export interface DayGroup<T> {
  /** "today", "yesterday" or the local date as YYYY-MM-DD. */
  key: string
  /** Epoch ms of local midnight of that day, for formatting the date. */
  start: number
  items: T[]
}

const startOfDay = (ms: number): number => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const pad = (n: number) => String(n).padStart(2, "0")

function dayKey(start: number, todayStart: number, yesterdayStart: number): string {
  if (start === todayStart) return "today"
  if (start === yesterdayStart) return "yesterday"
  const d = new Date(start)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Items must already be newest first; groups keep that order and an item with no valid time lands in the oldest group. */
export function groupByDay<T>(items: readonly T[], watchedAt: (item: T) => number, now = Date.now()): DayGroup<T>[] {
  const todayStart = startOfDay(now)
  const yesterday = new Date(todayStart)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayStart = yesterday.getTime()
  const groups: DayGroup<T>[] = []
  for (const item of items) {
    const at = watchedAt(item)
    const start = Number.isFinite(at) && at > 0 ? startOfDay(at) : (groups[groups.length - 1]?.start ?? todayStart)
    const key = dayKey(start, todayStart, yesterdayStart)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push(item)
    else groups.push({ key, start, items: [item] })
  }
  return groups
}
