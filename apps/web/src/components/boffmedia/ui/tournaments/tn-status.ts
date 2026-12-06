import type { StatusKey } from "@/components/boffmedia/ui/events/status-map"

/**
 * What a tournament's status means to a visitor. The API has one
 * `registration` status for both "sign-ups are open" and "sign-ups closed,
 * waiting to start"; `registrationOpen` tells them apart, so the visitor is
 * never sent to a register button that will refuse them.
 */
export type TnPhaseOfLife = "live" | "registration" | "upcoming" | "completed" | "cancelled" | "draft"

export function tnPhaseOfLife(status: string, registrationOpen?: boolean | null): TnPhaseOfLife {
  switch (status) {
    case "live":
    case "completed":
    case "cancelled":
    case "draft":
      return status
    case "registration":
      // Unknown (older payloads without the flag) reads as open: that is what
      // the status itself says.
      return registrationOpen === false ? "upcoming" : "registration"
    default:
      return "draft"
  }
}

/** Tournament phase -> platform status key (see events/status-map.ts). */
export const TN_STATUS_TONE: Record<TnPhaseOfLife, StatusKey> = {
  live: "live",
  registration: "open",
  upcoming: "soon",
  completed: "finished",
  cancelled: "cancelled",
  draft: "finished",
}

/** Listing order: what is happening now, then what you can still join, then the archive. */
const ORDER: Record<TnPhaseOfLife, number> = {
  live: 0,
  registration: 1,
  upcoming: 2,
  draft: 3,
  completed: 4,
  cancelled: 5,
}

const time = (iso?: string | null) => {
  const ms = iso ? Date.parse(iso) : NaN
  return Number.isNaN(ms) ? null : ms
}

/**
 * Sorts tournaments live → registration → upcoming → finished. Inside a group,
 * the soonest start first for what is still ahead, the most recent first for
 * the archive; undated ones go last in their group. Stable for equal keys.
 */
export function sortTournaments<
  T extends { status: string; registrationOpen?: boolean | null; startDate?: string | null; endDate?: string | null },
>(list: readonly T[]): T[] {
  return list
    .map((t, i) => ({ t, i, p: tnPhaseOfLife(t.status, t.registrationOpen) }))
    .sort((a, b) => {
      if (ORDER[a.p] !== ORDER[b.p]) return ORDER[a.p] - ORDER[b.p]
      const past = a.p === "completed" || a.p === "cancelled"
      const ka = time(past ? (a.t.endDate ?? a.t.startDate) : a.t.startDate)
      const kb = time(past ? (b.t.endDate ?? b.t.startDate) : b.t.startDate)
      if (ka != null && kb != null && ka !== kb) return past ? kb - ka : ka - kb
      if (ka != null && kb == null) return -1
      if (ka == null && kb != null) return 1
      return a.i - b.i
    })
    .map((x) => x.t)
}
