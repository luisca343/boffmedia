/**
 * Day and time words in the viewer's locale (D-44, D-45). Pure: callers pass the
 * resolved BCP-47 tag (`useFormat().intlLocale`), so no locale literal lives here.
 */

const DAY = 24 * 60 * 60 * 1000

/** "mar 21:00" within a week, "12 ene, 21:00" beyond it; the time is always in the viewer's zone. */
export function formatWhen(iso: string, tag: string, now: number = Date.now()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  const far = date.getTime() - now > 6 * DAY
  const day = new Intl.DateTimeFormat(tag, far ? { day: "numeric", month: "short" } : { weekday: "short" }).format(date)
  const time = new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date)
  return far ? `${day}, ${time}` : `${day.replace(/\.$/, "")} ${time}`
}

/** A Sunday, so weekday 0..6 maps straight onto it. */
const SUNDAY = Date.UTC(2024, 0, 7, 12)

/** "martes y jueves" (long) or "mar y jue" (short) for weekdays 0 = Sunday ... 6. */
export function formatDays(days: readonly number[], tag: string, width: "long" | "short"): string {
  const names = new Intl.DateTimeFormat(tag, { weekday: width, timeZone: "UTC" })
  const words = days.map((d) => names.format(new Date(SUNDAY + d * DAY)).replace(/\.$/, ""))
  return new Intl.ListFormat(tag, { style: width, type: "conjunction" }).format(words)
}
