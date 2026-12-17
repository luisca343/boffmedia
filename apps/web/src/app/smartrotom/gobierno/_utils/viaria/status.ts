import type { Network } from "../../_types/viaria"
import { closingFor, cutsFor } from "./causes"

/** What a driver meets on a segment. Never shown by colour alone: every status has a label and an icon. */
export type SegmentStatus = "open" | "closed" | "cut" | "paused" | "pending"

/**
 * Status of a segment in both directions, most severe first. A physical cut prevails over everything.
 * A closure caused only by works that are paused reads as «en pausa», not as an ordinary closure.
 * An issue still under review marks the segment as pending verification, but does not close it.
 */
export function segmentStatus(net: Network, segmentId: string): SegmentStatus {
  const dirs = ["ab", "ba"] as const
  if (dirs.some((d) => cutsFor(net, segmentId, d).length > 0)) return "cut"

  const closing = dirs.flatMap((d) => closingFor(net, segmentId, d))
  if (closing.length > 0) {
    const onlyPausedWorks = closing.every((c) => {
      if (c.kind !== "work" || c.sourceId === null) return false
      return net.works.find((w) => w.id === c.sourceId)?.state === "paused"
    })
    return onlyPausedWorks ? "paused" : "closed"
  }

  const verifying = net.issues.some((i) => i.segmentId === segmentId && (i.state === "pending" || i.state === "review"))
  return verifying ? "pending" : "open"
}
