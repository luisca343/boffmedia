import type { RoadGuide, RoadManeuver } from "@/services/mcef/mcefApi"
import { roadKind } from "@/services/mcef/roads/codes"

export type GuideTrouble = "offRoad" | "closed" | "noRoute" | "waiting"

/** What the sign says. Data only: the words live in the locale files. */
export type GuideLine =
  | { kind: "maneuver"; maneuver: RoadManeuver; exit?: number; distance?: number; road?: string; toward?: string }
  | { kind: "ready" }
  | { kind: "walk" }
  | { kind: "arrived" }
  | { kind: "trouble"; state: GuideTrouble }

/** Turns the semantic guide into a line. The mod sends manoeuvres as data, so no Spanish text is parsed here. */
export function guideLine(guide: RoadGuide): GuideLine {
  const { state, maneuver } = guide
  if (state === "arrived" || state === "walk") return { kind: state }
  if (state !== "ready") return { kind: "trouble", state }
  if (!maneuver) return { kind: "ready" }
  return {
    kind: "maneuver",
    maneuver,
    ...(guide.exit === undefined ? {} : { exit: guide.exit }),
    ...(guide.distance === undefined ? {} : { distance: guide.distance }),
    // The mod may send the inner name of a junction («J9») here: only the code of a road is worth a plate.
    ...(roadKind(guide.road) ? { road: guide.road } : {}),
    ...(guide.toward ? { toward: guide.toward } : {}),
  }
}
