/** Blocks as an integer count. Units and plurals are the caller's `t()` call, never built here. */
export function formatBlocks(n: number): string {
  return String(Math.round(n))
}

/** Travel time in whole seconds: one block counts as one metre, at the given speed in km/h. */
export function travelSeconds(blocks: number, kmh: number): number {
  return Math.ceil((blocks * 3.6) / kmh)
}

/** m:ss under an hour, h:mm:ss from an hour on. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, "0")
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${sec}`
  return `${m}:${sec}`
}
