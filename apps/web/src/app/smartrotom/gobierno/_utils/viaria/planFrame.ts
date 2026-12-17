import type { Network, Point } from "../../_types/viaria"
import { pointAlong } from "./geometry"

/**
 * How the schematic plan fits its frame. Pure: the frame size, the network and the names in, the scale and the
 * centre out. Names, markers and plates keep their size on the screen at any zoom, so they are measured in frame
 * units and the network is fitted with them: a long name at the edge pulls the network in instead of being cut.
 */

/** Size of a junction name, in frame units. */
export const NAME_SIZE = 22
/** Average advance of the bold serif used for names, as a share of its size. Slightly generous: never clip. */
const NAME_ADVANCE = 0.58
/** Room kept free on each side of the fitted plan, in frame units. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}
/** Radius of a junction marker with its roundabout ring. */
const MARKER = 18

export type NameAnchor = "start" | "middle" | "end"

/** Where a junction's name sits, relative to the junction, in frame units. */
export interface NamePlace {
  dx: number
  dy: number
  anchor: NameAnchor
}

/**
 * Beside the bullseye, on the side away from the roads that meet it, so the name never lands on its own marker or
 * on a road. Horizontal neighbours put the name left or right; a junction whose roads run mostly sideways keeps the
 * name above or below.
 */
export function namePlace(n: Network["nodes"][number], net: Network): NamePlace {
  const others = net.segments.flatMap((s) => (s.from === n.id ? [s.to] : s.to === n.id ? [s.from] : []))
  const near = others.flatMap((id) => {
    const m = net.nodes.find((x) => x.id === id)
    return m ? [m.at] : []
  })
  let dx = 0
  let dz = 1
  if (near.length > 0) {
    dx = n.at.x - near.reduce((sum, p) => sum + p.x, 0) / near.length
    dz = n.at.z - near.reduce((sum, p) => sum + p.z, 0) / near.length
  }
  const len = Math.hypot(dx, dz) || 1
  const nx = dx / len
  const nz = dz / len
  if (Math.abs(nx) > 0.45) {
    const side = nx > 0 ? 1 : -1
    return { dx: side * 22, dy: 8, anchor: side > 0 ? "start" : "end" }
  }
  return nz >= 0 ? { dx: 0, dy: 30, anchor: "middle" } : { dx: 0, dy: -22, anchor: "middle" }
}

/** Box a junction and its name take, relative to the junction, in frame units. */
interface Extent {
  left: number
  right: number
  top: number
  bottom: number
}

function nameExtent(place: NamePlace, text: string): Extent {
  const w = text.length * NAME_SIZE * NAME_ADVANCE
  const x0 = place.anchor === "start" ? place.dx : place.anchor === "end" ? place.dx - w : place.dx - w / 2
  const top = place.dy - NAME_SIZE * 0.8
  const bottom = place.dy + NAME_SIZE * 0.3
  return {
    left: Math.min(-MARKER, x0),
    right: Math.max(MARKER, x0 + w),
    top: Math.min(-MARKER, top),
    bottom: Math.max(MARKER, bottom),
  }
}

export interface FitInput {
  net: Network
  /** The name shown at each junction (a hidden junction shows its code, or nothing). */
  nameOf: (n: Network["nodes"][number]) => string
  width: number
  height: number
  /** Room kept free on each side: the compass, the zoom buttons, the scale tag, a card laid over the map. */
  insets: Insets
}

export interface Fit {
  /** Frame units per world block at zoom 1. */
  scale: number
  /** World point drawn at the middle of the frame at zoom 1. */
  centre: Point
}

/**
 * The largest scale at which every junction, its name and every road sample fit the frame inside `insets`, and the
 * world point to draw at the frame's middle so the plan sits in the middle of the free area. Searched, because names
 * keep their size while the network grows.
 */
export function fitPlan({ net, nameOf, width, height, insets }: FitInput): Fit {
  const items: { at: Point; e: Extent }[] = [
    ...net.nodes.map((n) => ({ at: n.at, e: nameExtent(namePlace(n, net), nameOf(n)) })),
    ...net.segments.flatMap((s) => s.samples.map((at) => ({ at, e: { left: -8, right: 8, top: -8, bottom: 8 } }))),
  ]
  if (items.length === 0) return { scale: 1, centre: { x: 0, z: 0 } }
  const availW = Math.max(1, width - insets.left - insets.right)
  const availH = Math.max(1, height - insets.top - insets.bottom)
  const box = (s: number) => {
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity
    for (const { at, e } of items) {
      minX = Math.min(minX, at.x * s + e.left)
      maxX = Math.max(maxX, at.x * s + e.right)
      minZ = Math.min(minZ, at.z * s + e.top)
      maxZ = Math.max(maxZ, at.z * s + e.bottom)
    }
    return { minX, maxX, minZ, maxZ }
  }
  const fits = (s: number) => {
    const b = box(s)
    return b.maxX - b.minX <= availW && b.maxZ - b.minZ <= availH
  }
  const xs = items.map((i) => i.at.x)
  const zs = items.map((i) => i.at.z)
  const spread = Math.max(1, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
  // Upper bound: the network alone filling the frame. Names only ever make the scale smaller.
  let lo = 0
  let hi = Math.max(availW, availH) / spread
  if (fits(hi)) lo = hi
  else for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  const scale = Math.max(lo, 1e-6)
  const b = box(scale)
  // The free area's middle sits (left − right) / 2 to the right of the frame's middle; the plan's box goes there.
  const shiftX = (insets.left - insets.right) / 2
  const shiftZ = (insets.top - insets.bottom) / 2
  return { scale, centre: { x: ((b.minX + b.maxX) / 2 - shiftX) / scale, z: ((b.minZ + b.maxZ) / 2 - shiftZ) / scale } }
}

/**
 * Where a road's code plate goes: of the points along the road (a third, half and two thirds of each segment), the
 * one farthest on the screen from every junction, so the plate never lands on a junction or its name.
 */
export function platePoint(net: Network, roadId: string, scale: number): Point | null {
  const nodes = net.nodes.map((n) => n.at)
  let best: Point | null = null
  let bestScore = -Infinity
  for (const s of net.segments) {
    if (s.roadId !== roadId) continue
    for (const pct of [50, 33, 67]) {
      const p = pointAlong(s.samples, pct)
      if (!p) continue
      const clear = nodes.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.z - q.z) * scale), Infinity)
      if (clear > bestScore + 0.5) {
        best = p
        bestScore = clear
      }
    }
  }
  return best
}
