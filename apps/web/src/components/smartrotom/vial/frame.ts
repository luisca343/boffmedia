import { between, type PlanPoint } from "./plan"

export type Size = { width: number; height: number }
export type Insets = { top?: number; right?: number; bottom?: number; left?: number }
/** Centre of the picture in blocks, and pixels per block. One scale on both axes: nothing is stretched. */
export type Frame = { x: number; z: number; scale: number }
export type Box = { x: number; y: number; width: number; height: number }

/** Blocks a frame shows at least, so two points side by side do not fill the screen with one road. */
const MIN_SPAN = 260

/** Fits the points into the part of the box that no overlay covers. No points: the world's centre, far out. */
export function fitFrame(points: readonly PlanPoint[], size: Size, insets: Insets = {}, maxScale = 0.6): Frame {
  if (points.length === 0) return { x: 0, z: 0, scale: 0.06 }
  const { top = 20, right = 20, bottom = 20, left = 20 } = insets
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minZ = Math.min(...zs)
  const maxZ = Math.max(...zs)
  const width = Math.max(60, size.width - left - right)
  const height = Math.max(60, size.height - top - bottom)
  const scale = Math.min(width / Math.max(maxX - minX, MIN_SPAN), height / Math.max(maxZ - minZ, MIN_SPAN), maxScale)
  return { x: (minX + maxX) / 2 - (left - right) / 2 / scale, z: (minZ + maxZ) / 2 - (top - bottom) / 2 / scale, scale }
}

export function toScreen(p: PlanPoint, frame: Frame, size: Size): { x: number; y: number } {
  return { x: (p.x - frame.x) * frame.scale + size.width / 2, y: (p.z - frame.z) * frame.scale + size.height / 2 }
}

export function linePath(points: readonly PlanPoint[], frame: Frame, size: Size): string {
  return points
    .map((p, i) => {
      const s = toScreen(p, frame, size)
      return `${i ? "L" : "M"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`
    })
    .join("")
}

export function lengthOf(points: readonly PlanPoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += between(points[i - 1], points[i])
  return total
}

/** The point a share of the way along a line, 0 to 1. */
export function pointAt(points: readonly PlanPoint[], share: number): PlanPoint | null {
  if (points.length === 0) return null
  let left = lengthOf(points) * share
  for (let i = 1; i < points.length; i++) {
    const step = between(points[i - 1], points[i])
    if (left <= step && step > 0) {
      const f = left / step
      return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * f, z: points[i - 1].z + (points[i].z - points[i - 1].z) * f }
    }
    left -= step
  }
  return points[points.length - 1]
}

/** A ledger of taken rectangles: names, shields and pins ask for a place and never print over each other. */
export class Ledger {
  private readonly taken: Box[] = []
  constructor(private readonly size: Size) {}

  block(box: Box): void {
    this.taken.push(box)
  }

  claim(box: Box): boolean {
    const inside = box.x >= 2 && box.y >= 2 && box.x + box.width <= this.size.width - 2 && box.y + box.height <= this.size.height - 2
    const free = this.taken.every((o) => box.x >= o.x + o.width || o.x >= box.x + box.width || box.y >= o.y + o.height || o.y >= box.y + box.height)
    if (!inside || !free) return false
    this.taken.push(box)
    return true
  }
}

const STEPS = [20, 50, 100, 200, 500, 1000, 2000, 5000]

/** The first round length whose bar is long enough to read. */
export function scaleBar(scale: number): { blocks: number; width: number } {
  const blocks = STEPS.find((b) => b * scale >= 54) ?? STEPS[STEPS.length - 1]
  return { blocks, width: Math.round(blocks * scale) }
}

type Bounds = { minX: number; minZ: number; maxX: number; maxZ: number }

/** Slides a frame until the box shows no ground beyond `bounds`. An axis wider than the bounds stays as it was. */
export function keepInside(frame: Frame, size: Size, bounds: Bounds): Frame {
  const slide = (centre: number, half: number, min: number, max: number) => (max - min < half * 2 ? centre : Math.max(min + half, Math.min(max - half, centre)))
  return {
    ...frame,
    x: slide(frame.x, size.width / 2 / frame.scale, bounds.minX, bounds.maxX),
    z: slide(frame.z, size.height / 2 / frame.scale, bounds.minZ, bounds.maxZ),
  }
}
