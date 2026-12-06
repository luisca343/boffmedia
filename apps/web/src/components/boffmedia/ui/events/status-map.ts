// The one status vocabulary of the platform. A domain status (event, tournament,
// randomizer config, admin job, key, report phase...) maps to a StatusKey here, and
// a StatusKey maps to Badge props. Components render
//   <Badge {...statusBadge(EVENT_STATUS[status])}>{label}</Badge>
// and never pick a tone themselves, so "live" means the same thing on every page.
// No JSX and no "use client": server components, admin screens and tests import it.
import type { Tone } from "@boffmedia/ui"

/**
 * - `live`      happening now (solid accent + pulsing dot)
 * - `open`      you can act on it now (registration open, available, done well)
 * - `soon`      scheduled / waiting, nothing to do yet
 * - `playing`   in progress, but not the headline "live" (a match, a round, a job)
 * - `finished`  over, inactive, or unknown (the fallback)
 * - `cancelled` cancelled, failed or refused
 * - `tag`       category emphasis (role, pinned, featured), not a lifecycle state
 */
export type StatusKey = "live" | "open" | "soon" | "playing" | "finished" | "cancelled" | "tag"

/** Props spread onto `<Badge>`. */
export interface StatusBadge {
  tone: Tone
  live?: true
  dot?: true
}

export const STATUS_BADGE: Record<StatusKey, StatusBadge> = {
  live: { tone: "accent", live: true, dot: true },
  open: { tone: "ok" },
  soon: { tone: "info" },
  playing: { tone: "warn", dot: true },
  finished: { tone: "neutral" },
  cancelled: { tone: "bad" },
  tag: { tone: "accent" },
}

/** Badge props for a status key. An unknown, null or undefined key is `finished` (neutral): a raw string can never render a false live. */
export function statusBadge(key: string | null | undefined): StatusBadge {
  return (key != null && Object.prototype.hasOwnProperty.call(STATUS_BADGE, key) ? STATUS_BADGE[key as StatusKey] : null) ?? STATUS_BADGE.finished
}

/** Event lifecycle (`eventStatus()` in events-util). */
export const EVENT_STATUS: Record<string, StatusKey> = {
  active: "live",
  upcoming: "soon",
  completed: "finished",
}

/** Randomizer config (admin). `closed` = closed for edits, awaiting publish. */
export const RANDOMIZER_STATUS: Record<string, StatusKey> = {
  draft: "finished",
  open: "open",
  closed: "soon",
  published: "tag",
}

/** Randomlocke assignment (admin and public pack view). `verified` also gets a check icon at the call site. */
export const RANDOMLOCKE_STATUS: Record<string, StatusKey> = {
  pending: "finished",
  claimed: "soon",
  patched: "open",
  verified: "open",
}

/** Admin background job (`AvJobStatus`). */
export const JOB_STATUS: Record<string, StatusKey> = {
  idle: "finished",
  queued: "soon",
  running: "playing",
  done: "open",
  error: "cancelled",
  cancelled: "finished",
}

/** Match report phase (`TmReportPhase`). Icons live in `REPORT_PHASE_BADGE` (tournaments/TmReport). */
export const REPORT_PHASE_STATUS: Record<string, StatusKey> = {
  verified: "open",
  awaiting: "playing",
  dispute: "cancelled",
  incoming: "playing",
  edit: "soon",
}

/** Giveaway key (`KvStatus`): available gets the bookmark icon, given the check icon. */
export const KEY_STATUS: Record<string, StatusKey> = {
  available: "open",
  given: "finished",
}

/** Community member state (admin). Unlike the maps above, the values are Badge props:
 *  `active` is `open` plus a dot, `muted` and `banned` are plain warn / bad badges. */
export const MEMBER_STATUS: Record<string, StatusBadge> = {
  active: { ...STATUS_BADGE.open, dot: true },
  muted: { tone: "warn" },
  banned: { tone: "bad" },
}
