// `formatDuration` parses Twitch's "1h2m30s" strings, which nothing in
// `@boffmedia/ui/format` does. Relative time is `timeAgoLong` from there, bound
// to the viewer's locale through `useFormat()`.

/** Hours, minutes and seconds of a Helix duration ("1h2m30s", "2m30s", "30s"). */
export function parseDuration(duration: string | undefined): { h: number; m: number; s: number } {
  const text = duration ?? ""
  return {
    h: Number(text.match(/(\d+)h/)?.[1] ?? 0),
    m: Number(text.match(/(\d+)m/)?.[1] ?? 0),
    s: Number(text.match(/(\d+)s/)?.[1] ?? 0),
  }
}

/** "3:12:40" / "2:30": the clock form, for tables. */
export function formatDuration(duration: string | undefined): string {
  const { h, m, s } = parseDuration(duration)
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
  return `${m}:${String(s).padStart(2, "0")}`
}

/** A clip's length in seconds as "0:30". */
export function formatSeconds(total: number): string {
  const secs = Math.max(0, Math.round(total))
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
}
