import { intlLocale } from "@boffmedia/ui/locale"

export const MEWTWITCH_BASE = "/smartrotom/mewtwitch"

/** Twitch image URLs carry {width}x{height} placeholders (videos prefix them with %): fill them in. */
export function twitchThumb(url: string | undefined, w = 640, h = 360): string {
  if (!url) return ""
  return url.replace(/%?\{width\}/g, String(w)).replace(/%?\{height\}/g, String(h))
}

function startMs(startedAt?: string): number | undefined {
  if (!startedAt) return undefined
  const start = new Date(startedAt).getTime()
  return Number.isNaN(start) ? undefined : start
}

/** Whole hours and minutes between two instants, for "estuvo 3 h 02 min en el aire". */
export function elapsedHm(startedAt: string | undefined, until: number): { h: number; m: number } {
  const start = startMs(startedAt)
  const mins = start === undefined ? 0 : Math.max(0, Math.floor((until - start) / 60000))
  return { h: Math.floor(mins / 60), m: mins % 60 }
}

/** "3:42": hours and zero-padded minutes on air, for the directory's Tiempo column. */
export function uptimeClock(startedAt?: string, now: number = Date.now()): string {
  const start = startMs(startedAt)
  if (start === undefined) return ""
  const mins = Math.max(0, Math.floor((now - start) / 60000))
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`
}

/** "2:14:08": the strip's live clock, h:mm:ss since the stream started. */
export function liveClock(startedAt?: string, now: number = Date.now()): string {
  const start = startMs(startedAt)
  if (start === undefined) return ""
  const secs = Math.max(0, Math.floor((now - start) / 1000))
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

// Compact count in the viewer's locale: "32,4 K" · "1,2 M".
export { formatCompact as compactCount } from "@boffmedia/ui/format"

/** A Helix language code ("es") as a name in the viewer's language, sentence-cased. "" for unknown or "other". */
export function languageName(code: string | undefined, locale?: string | null): string {
  if (!code || code === "other") return ""
  try {
    const name = new Intl.DisplayNames([intlLocale(locale)], { type: "language" }).of(code) ?? ""
    return name ? name.charAt(0).toLocaleUpperCase(intlLocale(locale)) + name.slice(1) : ""
  } catch {
    return ""
  }
}
