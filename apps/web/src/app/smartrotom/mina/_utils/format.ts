const HOUR_MS = 3_600_000

/** 125000 -> "02:05". Negative values read as 00:00. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

/** `value`'s share of `total` in percent, rounded to 2 decimals (rendered via next-intl formatting). */
export function oddsShare(value: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((value / total) * 10000) / 100
}

/** A stable hue (0-359) from a username: the same player always gets the same avatar colour. */
export function avatarHue(username: string): number {
  let h = 0
  for (let i = 0; i < username.length; i += 1) h = (h * 31 + username.charCodeAt(i)) >>> 0
  return h % 360
}

/** Fill share (0-1) of the next energy cell, given the ms left until it charges (1 h per cell). */
export function nextCellFill(remainingMs: number): number {
  return Math.min(1, Math.max(0, 1 - remainingMs / HOUR_MS))
}
