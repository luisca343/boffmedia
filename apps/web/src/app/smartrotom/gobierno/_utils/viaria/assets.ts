import type { Asset, Network } from "../../_types/viaria"

/** Items on one segment, in position order from A. Items on other segments never appear. */
export function assetsOnSegment(net: Network, segmentId: string): Asset[] {
  return net.assets.filter((a) => a.segmentId === segmentId).sort((x, y) => x.at - y.at)
}

/**
 * Every item at the same spot of a segment: a gantry and a sign on the same metre are both listed, so none
 * is hidden behind the other. `tolerance` is in percentage points of the segment.
 */
export function assetsAtSpot(net: Network, asset: Asset, tolerance = 2): Asset[] {
  return assetsOnSegment(net, asset.segmentId).filter((a) => Math.abs(a.at - asset.at) <= tolerance)
}

/** Blocks from A for a position in percent of the segment length, rounded to whole blocks. */
export function blocksFromA(length: number, pct: number): number {
  return Math.round((length * pct) / 100)
}
