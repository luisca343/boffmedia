import type { RoadGuide, RoadManeuver } from "@/services/mcef/mcefApi"

export type GuideStateKey = "ready" | "waiting" | "arrived" | "offRoad" | "closed" | "noRoute"

/** One sentence for the guide panel. Keys only: the words live in the locale files. */
export type GuideLine =
  | { kind: "state"; key: GuideStateKey }
  | { kind: "walk"; distance: number }
  | {
      kind: "maneuver"
      maneuverKey: "straight" | "left" | "right" | "turnAround" | "roundabout" | "roundaboutExit" | "arrive"
      distance?: number
      road?: string
    }

/**
 * Turns the semantic guide into a line. The HUD sends maneuvers as data, so no Spanish text is
 * parsed here. A roundabout without a reliable exit number reads as «En la rotonda».
 */
export function guideLine(guide: RoadGuide): GuideLine {
  switch (guide.state) {
    case "arrived":
      return { kind: "state", key: "arrived" }
    case "waiting":
      return { kind: "state", key: "waiting" }
    case "offRoad":
      return { kind: "state", key: "offRoad" }
    case "closed":
      return { kind: "state", key: "closed" }
    case "noRoute":
      return { kind: "state", key: "noRoute" }
    case "walk":
      return { kind: "walk", distance: Math.max(0, Math.round(guide.distance ?? guide.remaining ?? 0)) }
    default:
      break
  }
  if (!guide.maneuver) return { kind: "state", key: "ready" }
  return {
    kind: "maneuver",
    maneuverKey: maneuverKey(guide.maneuver, guide.exit),
    distance: guide.distance === undefined ? undefined : Math.max(0, Math.round(guide.distance)),
    road: guide.road || undefined,
  }
}

function maneuverKey(m: RoadManeuver, exit: number | undefined): "straight" | "left" | "right" | "turnAround" | "roundabout" | "roundaboutExit" | "arrive" {
  if (m === "roundabout") return exit !== undefined ? "roundaboutExit" : "roundabout"
  return m
}
