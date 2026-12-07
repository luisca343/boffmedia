/**
 * Pure rules of the MewTube watch-progress saver (plan D-49). The hook owns the
 * timers and the player; everything it decides lives here so it is tested alone.
 */

/** The account history takes 30 writes a minute per player; one write every 15 s stays far below it. */
export const SAVE_FLOOR_MS = 15_000
/** Closing moments (pause, tab hidden, leaving) may beat the floor, but not repeat within the same second. */
export const FINAL_GAP_MS = 1_000
/** Inside this share of the video a saved position is worth resuming from. */
export const RESUME_MIN = 0.05
export const RESUME_MAX = 0.95

export type SaveReason = "tick" | "seek" | "pause" | "hidden" | "unload"

/**
 * Whether a position may be written now. `lastSavedAt` is the time of the last
 * write (null before the first). Ticks and seeks wait for the 15 s floor; pause,
 * hidden and unload save as soon as one second has passed since the last write.
 */
export function shouldSave(lastSavedAt: number | null, now: number, reason: SaveReason): boolean {
  if (lastSavedAt === null) return true
  const gap = now - lastSavedAt
  if (reason === "tick" || reason === "seek") return gap >= SAVE_FLOOR_MS
  return gap >= FINAL_GAP_MS
}

/** A position the API accepts: whole seconds, never negative, never past the end when the end is known. */
export function clampPosition(position: number, duration: number): number {
  if (!Number.isFinite(position) || position < 0) return 0
  const whole = Math.floor(position)
  return Number.isFinite(duration) && duration > 0 ? Math.min(whole, Math.floor(duration)) : whole
}

/**
 * Where to resume, in seconds, or null to start from the beginning. Only a
 * position between 5 % and 95 % counts: a few seconds in is not worth a prompt
 * and past 95 % the video is finished. The stored duration wins; the player's
 * (`duration`) covers an entry saved without one.
 */
export function resumeFrom(
  entry: { positionSec: number | null; durationSec: number | null } | null | undefined,
  duration = 0,
): number | null {
  if (!entry || entry.positionSec === null) return null
  const total = entry.durationSec && entry.durationSec > 0 ? entry.durationSec : duration
  if (!Number.isFinite(total) || total <= 0) return null
  const share = entry.positionSec / total
  return share >= RESUME_MIN && share <= RESUME_MAX ? Math.floor(entry.positionSec) : null
}

/** Whole percent of a saved position, for the bar on a thumbnail. Empty when there is nothing to show. */
export function watchedPercent(entry: { positionSec: number | null; durationSec: number | null }): number | null {
  if (entry.positionSec === null || !entry.durationSec || entry.durationSec <= 0) return null
  const share = entry.positionSec / entry.durationSec
  if (!Number.isFinite(share) || share <= 0) return null
  return Math.min(100, Math.max(1, Math.round(share * 100)))
}

/** m:ss, or h:mm:ss from an hour. */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export type WatchedKind = "none" | "partial" | "full"

/**
 * How a saved percent reads on a card: "partial" between 5 % and 95 % (bar and
 * "visto al n %"), "full" past 95 % ("visto entero"), "none" for a few seconds
 * in or an unknown position.
 */
export function watchedKind(percent: number | null | undefined): WatchedKind {
  if (percent === null || percent === undefined) return "none"
  if (percent > RESUME_MAX * 100) return "full"
  return percent >= RESUME_MIN * 100 ? "partial" : "none"
}
