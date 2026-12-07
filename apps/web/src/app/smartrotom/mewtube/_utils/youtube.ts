import type { ChannelInfo, Video } from "../types"
import { timeAgoLong as relativeTime } from "@boffmedia/ui/format"
import { intlLocale } from "@boffmedia/ui/locale"

export const MEWTUBE_BASE = "/smartrotom/mewtube"

/** Resolve a video id across the search/videos/playlistItem shapes. */
export function videoIdOf(v: Video): string {
  if (typeof v.id === "string") return v.id
  return v.id?.videoId ?? v.snippet.resourceId?.videoId ?? ""
}

export function thumbOf(
  v: { snippet: { thumbnails: Video["snippet"]["thumbnails"] } },
  large = false,
): string | undefined {
  const t = v.snippet.thumbnails
  if (large && t.maxres?.url) return t.maxres.url
  return t.high?.url ?? t.medium?.url ?? t.standard?.url ?? t.default?.url
}

/** Avatar of a channel, small image first (it is drawn at 24 to 96 px). */
export function channelAvatarOf(c: Pick<ChannelInfo, "snippet">, large = false): string | undefined {
  const t = c.snippet.thumbnails
  return large ? (t.high?.url ?? t.medium?.url ?? t.default?.url) : (t.medium?.url ?? t.default?.url ?? t.high?.url)
}

/** Locale-aware compact count: "1,2 M" (es) / "1.2 M" (en) · "248 K" · "812". */
export function formatCount(raw?: string | number, locale?: string | null): string {
  const n = typeof raw === "number" ? raw : parseInt(raw ?? "", 10)
  if (!Number.isFinite(n)) return ""
  const tag = intlLocale(locale)
  if (n >= 1_000_000) {
    const millions = (n / 1_000_000).toLocaleString(tag, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
      useGrouping: false,
    })
    return `${millions} M`
  }
  if (n >= 1_000) return `${Math.round(n / 1_000)} K`
  return n.toLocaleString(tag)
}

/** ISO8601 duration (PT1H2M30S) → seconds, or undefined. */
export function durationSeconds(iso?: string): number | undefined {
  if (!iso) return undefined
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return undefined
  return +(m[1] ?? 0) * 3600 + +(m[2] ?? 0) * 60 + +(m[3] ?? 0)
}

/** Seconds → "1:02:30" / "27:14". */
export function formatClock(total: number): string {
  if (!Number.isFinite(total) || total < 0) return "0:00"
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = Math.floor(total % 60)
  const pad = (x: number) => x.toString().padStart(2, "0")
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** ISO8601 duration (PT1H2M30S) → "1:02:30" / "27:14". */
export function formatDuration(iso?: string): string | undefined {
  const s = durationSeconds(iso)
  return s === undefined ? undefined : formatClock(s)
}

/** The first video id inside a YouTube thumbnail URL (…/vi/<id>/hqdefault.jpg), or undefined. */
export function videoIdFromThumb(url?: string): string | undefined {
  return url?.match(/\/vi(?:_webp)?\/([A-Za-z0-9_-]{11})\//)?.[1]
}

/** Dated long form in the viewer's locale: "3 de marzo de 2024". */
export function formatLongDate(iso?: string, locale?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" }).format(d)
}

// Long-form relative time, locale-aware: "hace 3 días" / "3 days ago".
export { relativeTime }
