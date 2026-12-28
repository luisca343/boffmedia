import type { Asset, Network } from "../../_types/viaria"
import { needsCare } from "./board"
import { openIssueForAsset } from "./issues"

/** What an inspection covers: one segment, or every segment of one road. */
export type InspectionScope = { kind: "segment"; segmentId: string } | { kind: "road"; roadId: string }

export interface InspectionResult {
  /** Everything registered in the scope that was not withdrawn. */
  reviewed: Asset[]
  /** What is damaged or missing, each with the open report that already tells it, or null. */
  anomalies: { asset: Asset; issueId: string | null }[]
}

/**
 * Reviews what is registered in a scope. It says what the register holds, never that nothing else is wrong there.
 */
export function inspectScope(net: Network, scope: InspectionScope): InspectionResult {
  const within = new Set(net.segments.filter((s) => (scope.kind === "segment" ? s.id === scope.segmentId : s.roadId === scope.roadId)).map((s) => s.id))
  const reviewed = net.assets.filter((a) => within.has(a.segmentId) && a.state !== "removed")
  return { reviewed, anomalies: reviewed.filter(needsCare).map((asset) => ({ asset, issueId: openIssueForAsset(net, asset.id)?.id ?? null })) }
}
