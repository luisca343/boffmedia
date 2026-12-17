import type { Network, Node, Point, Roundabout, Segment } from "../../_types/viaria"
import { segmentStatus, type SegmentStatus } from "./status"
import { planTrip } from "./network"

const TAU = Math.PI * 2
const positive = (angle: number) => ((angle % TAU) + TAU) % TAU
/** Distance from the hub after which the drawn road gives its direction. Shorter reads are noise. */
const TANGENT_REACH = 10

/**
 * Whether a router node is a roundabout. `junctionType` is the rule when the server sends it; only an
 * older server, which predates the field, is read through the operator's «circle» group.
 */
export function isRoundaboutNode(junctionType: string | undefined, group: string): boolean {
  return junctionType === undefined ? group === "circle" : junctionType === "roundabout"
}

/**
 * The direction in which a road leaves the hub, read from its drawn geometry. The label position and the
 * row order of the list play no part. Returns null when the geometry is too short to read a direction.
 */
export function armBearing(seg: Pick<Segment, "from" | "samples">, hubId: string): number | null {
  const pts: Point[] = seg.from === hubId ? seg.samples : [...seg.samples].reverse()
  if (pts.length < 2) return null
  const origin = pts[0]
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - origin.x,
      dz = pts[i].z - origin.z
    if (Math.hypot(dx, dz) >= TANGENT_REACH) return Math.atan2(dz, dx)
  }
  const last = pts[pts.length - 1]
  const dx = last.x - origin.x,
    dz = last.z - origin.z
  return dx || dz ? Math.atan2(dz, dx) : null
}

export interface ArmView {
  segmentId: string
  /** The node at the far end of the arm. */
  otherNodeId: string
  /** Direction leaving the hub, in radians on the world X/Z plane (increasing is clockwise on screen). */
  bearing: number
  /** The arm the traffic came in by. It is not an exit and is never counted. */
  entry: boolean
  /** Exit number in circulation order, from 1. Null for the entry arm. */
  exit: number | null
  announcedNodeId: string | null
  open: boolean
  status: SegmentStatus
}

/**
 * The arms of one roundabout, in circulation order from the entry. Right-hand traffic goes anticlockwise, so
 * the first exit is the arm met first when turning away from the entry. Every physical arm counts, even one
 * that is closed or cut further on: it is still there. The result is null when the roundabout is unknown.
 */
export function arrangeArms(net: Network, roundaboutId: string, entrySegmentId: string | null): ArmView[] | null {
  const ring = net.roundabouts.find((r) => r.id === roundaboutId)
  if (!ring) return null
  const hub = net.nodes.find((n) => n.id === ring.nodeId)
  if (!hub) return null

  const arms = ringArms(net, ring, hub)
  if (arms.length === 0) return []
  const entry = arms.find((a) => a.segmentId === entrySegmentId) ?? arms[0]
  const turn = (a: { bearing: number }) => positive(entry.bearing - a.bearing)
  const exits = arms.filter((a) => a !== entry).sort((a, b) => turn(a) - turn(b))
  const ordered: ArmView[] = [{ ...entry, entry: true, exit: null }, ...exits.map((a, i) => ({ ...a, entry: false, exit: i + 1 }))]
  return ordered
}

function ringArms(net: Network, ring: Roundabout, hub: Node): ArmView[] {
  const out: ArmView[] = []
  for (const arm of ring.arms) {
    const seg = net.segments.find((s) => s.id === arm.segmentId)
    if (!seg) continue
    const otherNodeId = seg.from === hub.id ? seg.to : seg.from
    const other = net.nodes.find((n) => n.id === otherNodeId)
    // A road without readable geometry falls back to the node position; the order stays geometric.
    const bearing =
      armBearing(seg, hub.id) ??
      (other ? Math.atan2(other.at.z - hub.at.z, other.at.x - hub.at.x) : 0)
    out.push({
      segmentId: seg.id,
      otherNodeId,
      bearing,
      entry: false,
      exit: null,
      announcedNodeId: arm.announcedNodeId,
      open: arm.open,
      status: segmentStatus(net, seg.id),
    })
  }
  return out
}

/**
 * Visible nodes an arm may announce as its destination: advertised, not the roundabout itself, and reachable
 * from the arm's far end without using that arm. Hidden names never reach the list.
 */
export function announceableFor(net: Network, roundaboutId: string, armSegmentId: string): Node[] {
  const ring = net.roundabouts.find((r) => r.id === roundaboutId)
  if (!ring) return []
  const arm = net.segments.find((s) => s.id === armSegmentId)
  if (!arm) return []
  const far = arm.from === ring.nodeId ? arm.to : arm.from
  return net.nodes.filter((n) => {
    if (!n.advertised || n.id === ring.nodeId) return false
    if (n.id === far) return true
    return planTrip(net, far, n.id, { omitSegmentId: armSegmentId }).state === "ready"
  })
}

/** Whether closing this arm leaves its far end without any other way to the hub. */
export function isolatesOnClose(net: Network, roundaboutId: string, armSegmentId: string): boolean {
  const ring = net.roundabouts.find((r) => r.id === roundaboutId)
  const arm = net.segments.find((s) => s.id === armSegmentId)
  if (!ring || !arm) return false
  const far = arm.from === ring.nodeId ? arm.to : arm.from
  return planTrip(net, far, ring.nodeId, { omitSegmentId: armSegmentId }).state === "noRoute"
}
