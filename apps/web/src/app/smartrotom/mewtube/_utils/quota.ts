/**
 * YouTube's daily quota resets at midnight America/Los_Angeles. This returns
 * that moment as a Date; the caller formats it in the viewer's own time zone.
 */
export function nextQuotaReset(now: Date = new Date()): Date {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/Los_Angeles",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(now)
  const num = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const sinceMidnight = num("hour") * 3600 + num("minute") * 60 + num("second")
  return new Date(now.getTime() + (24 * 3600 - sinceMidnight) * 1000)
}
