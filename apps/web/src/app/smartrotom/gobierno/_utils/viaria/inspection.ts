import type { Asset, Network } from "../../_types/viaria"
import { openIssueForAsset } from "./issues"

/** What an inspection covers: one segment, or every segment of one road. */
export type InspectionScope = { kind: "segment"; segmentId: string } | { kind: "road"; roadId: string }

export interface InspectionResult {
  scope: InspectionScope
  /** Every item in the scope that is still on the road. Withdrawn items are not reviewed. */
  reviewed: Asset[]
  /** Damaged or missing items, each with whether an open report already describes it. */
  anomalies: { asset: Asset; reported: boolean }[]
}

/**
 * Reviews the items in a scope. Pure: the result is what was seen in the network, never a claim about what
 * is absent. An item that is not listed here was not reviewed, which is different from being gone.
 */
export function inspectScope(net: Network, scope: InspectionScope): InspectionResult | null {
  const segments = scope.kind === "segment" ? net.segments.filter((s) => s.id === scope.segmentId) : net.segments.filter((s) => s.roadId === scope.roadId)
  if (segments.length === 0) return null
  const inScope = new Set(segments.map((s) => s.id))
  const reviewed = net.assets.filter((a) => inScope.has(a.segmentId) && a.state !== "removed")
  const anomalies = reviewed
    .filter((a) => a.state === "damaged" || a.state === "missing")
    .map((asset) => ({ asset, reported: openIssueForAsset(net, asset.id) !== null }))
  return { scope, reviewed, anomalies }
}

/** The scope as a key, so a result can be matched to the scope it was produced for. */
export const scopeKey = (scope: InspectionScope): string => (scope.kind === "segment" ? `segment:${scope.segmentId}` : `road:${scope.roadId}`)
