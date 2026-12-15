/**
 * The Arcade day: it rolls over at 06:00 Europe/Madrid, not at midnight and not at the
 * browser's own time zone. Ported from the API's `arcade-day.ts` (apps/web cannot import
 * apps/api) so the local retos and the daily seeds change day at the same instant the
 * server's prize does. Pure functions.
 */
export const ARCADE_TIME_ZONE = "Europe/Madrid"
export const ARCADE_RESET_HOUR = 6

// Only the numeric parts are read, never displayed: a locale-free tag that pins the Gregorian
// calendar and Latin digits so the parts parse the same in every browser language.
const formatter = new Intl.DateTimeFormat("en-u-ca-gregory-nu-latn", {
  timeZone: ARCADE_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
})

interface MadridParts {
  year: number
  month: number
  day: number
  hour: number
}

function madridParts(at: Date): MadridParts {
  const parts: Record<string, number> = {}
  for (const part of formatter.formatToParts(at)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value)
  }
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour }
}

const pad = (value: number) => String(value).padStart(2, "0")

/** "YYYY-MM-DD" of the Arcade day an instant belongs to. */
export function arcadeDayOf(at: Date | string | number): string {
  const p = madridParts(new Date(at))
  // Calendar arithmetic on the Madrid date through UTC, which has no DST.
  const day = new Date(Date.UTC(p.year, p.month - 1, p.day))
  if (p.hour < ARCADE_RESET_HOUR) day.setUTCDate(day.getUTCDate() - 1)
  return `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`
}

/**
 * A day key as a Date at noon UTC, so formatting it in any zone shows the same calendar
 * date ("Reto del 10 de diciembre").
 */
export function dayKeyToDate(dayKey: string): Date {
  const [year, month, day] = dayKey.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12))
}
