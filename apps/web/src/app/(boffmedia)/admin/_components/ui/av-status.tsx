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

export const TEAM_TAG: Record<string, AvStatus> = {
  active: { icon: "check", tone: "neutral" },
  withdrew: { icon: "logout", tone: "neutral" },
  disqualified: { icon: "x", tone: "bad" },
}

/** An unknown status is still readable: grey, with a neutral glyph. */
export const UNKNOWN_TAG: AvStatus = { icon: "info", tone: "neutral" }
