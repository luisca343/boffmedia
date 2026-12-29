import type { IconName } from "@boffmedia/ui"

// Generic tournament competitor: a solo player, a team/squad or a scoring entry.
// Sourced from the (future) tournaments API. [deferred]
export type TnKind = "solo" | "team" | "entry"

export interface TnCompetitor {
  id: string
  kind: TnKind
  name: string
  tag?: string
  flag?: string
  country?: string
  countryName?: string
  seed?: number
  hue?: number
  avatar?: string
  /** Profile handle — the name links to /u/<handle> when set (people, never teams). */
  handle?: string
  roster?: unknown[]
  // records / extra fields tolerated by the standings + live views
  w?: number
  l?: number
  d?: number
  pts?: number
}

// Values are keys under `torneos.format.*` — resolve with t(TN_FORMAT_LABEL_KEY[format]).
export const TN_FORMAT_LABEL_KEY: Record<string, string> = {
  swiss: "swiss",
  single: "single",
  double: "double",
  groups: "groups",
  roundrobin: "roundrobin",
  leaderboard: "leaderboard",
}

export const TN_FORMAT_ICON: Record<string, IconName> = {
  swiss: "list",
  single: "trophy",
  double: "trophy",
  groups: "grid",
  roundrobin: "list",
  leaderboard: "chart",
}

/** A single elimination match seat pairing. */
export interface TnMatch {
  id?: number
  position?: number
  bestOf?: number
  top: TnCompetitor | null
  bot: TnCompetitor | null
  topSeed?: number | null
  botSeed?: number | null
  g1: number | null
  g2: number | null
  status: string
  winner?: TnCompetitor | null
  bracket?: string
  reset?: boolean
}

/** Match status string -> a DkLive status. Anything unknown is closed (neutral), never live. */
export function tnMatchLive(status: string | null | undefined): "playing" | "pending" | "soon" | "final" {
  return status === "playing" || status === "pending" || status === "soon" ? status : "final"
}
