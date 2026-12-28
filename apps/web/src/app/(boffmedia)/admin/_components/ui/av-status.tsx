import type { IconName, Tone } from "@boffmedia/ui"

/**
 * How each domain status is drawn in the console: props for `StatusTag`.
 * Colour is for what is happening now or needs someone; the rest stays grey.
 */
export interface AvStatus {
  icon: IconName
  tone: Tone
}

export const EVENT_TAG: Record<string, AvStatus> = {
  active: { icon: "play", tone: "ok" },
  upcoming: { icon: "calendar", tone: "neutral" },
  completed: { icon: "check", tone: "neutral" },
}

export const RANDOMIZER_TAG: Record<string, AvStatus> = {
  draft: { icon: "edit", tone: "warn" },
  open: { icon: "play", tone: "ok" },
  closed: { icon: "lock", tone: "neutral" },
  published: { icon: "check", tone: "neutral" },
}

/** A participant's sealed seed, from unclaimed to checked by the judge. */
export const ASSIGNMENT_TAG: Record<string, AvStatus> = {
  pending: { icon: "clock", tone: "neutral" },
  claimed: { icon: "user", tone: "neutral" },
  patched: { icon: "cube", tone: "neutral" },
  verified: { icon: "check", tone: "ok" },
}

export const TEAM_TAG: Record<string, AvStatus> = {
  active: { icon: "check", tone: "neutral" },
  withdrew: { icon: "logout", tone: "neutral" },
  disqualified: { icon: "x", tone: "bad" },
}

export type ReleaseState = "draft" | "rolling" | "paused" | "published"

export const RELEASE_TAG: Record<ReleaseState, AvStatus> = {
  draft: { icon: "edit", tone: "warn" },
  rolling: { icon: "upload", tone: "ok" },
  paused: { icon: "pause", tone: "warn" },
  published: { icon: "check", tone: "neutral" },
}

export const TCGP_SET_TAG: Record<string, AvStatus> = {
  ok: { icon: "check", tone: "neutral" },
  "images-partial": { icon: "image", tone: "warn" },
  "cards-partial": { icon: "cards", tone: "warn" },
  missing: { icon: "x", tone: "bad" },
}

export const TOURNAMENT_TAG: Record<string, AvStatus> = {
  live: { icon: "play", tone: "accent" },
  registration: { icon: "userPlus", tone: "ok" },
  upcoming: { icon: "lock", tone: "neutral" },
  draft: { icon: "edit", tone: "warn" },
  completed: { icon: "check", tone: "neutral" },
  cancelled: { icon: "x", tone: "neutral" },
}

export const PHASE_TAG: Record<string, AvStatus> = {
  pending: { icon: "clock", tone: "neutral" },
  live: { icon: "play", tone: "accent" },
  completed: { icon: "check", tone: "neutral" },
}

export const CHANGELOG_TAG: Record<string, AvStatus> = {
  draft: { icon: "edit", tone: "warn" },
  published: { icon: "check", tone: "neutral" },
  unpublished: { icon: "eyeOff", tone: "neutral" },
}

/** An unknown status is still readable: grey, with a neutral glyph. */
export const UNKNOWN_TAG: AvStatus = { icon: "info", tone: "neutral" }

/** Who a tool is open to. */
export const TOOL_ACCESS_TAG: Record<"enabled" | "staff" | "disabled", AvStatus> = {
  enabled: { icon: "eye", tone: "neutral" },
  staff: { icon: "users", tone: "warn" },
  disabled: { icon: "eyeOff", tone: "bad" },
}
