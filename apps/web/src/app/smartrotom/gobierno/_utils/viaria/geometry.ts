import type { Network, Point, Segment } from "../../_types/viaria"

/** Extent of the network in world X/Z. Empty networks get a unit box so the plan still has a frame. */
export interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export function boundsOf(net: Network): Bounds {
  const pts: Point[] = [...net.nodes.map((n) => n.at), ...net.segments.flatMap((s) => s.samples)]
  if (pts.length === 0) return { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minZ = Math.min(minZ, p.z)
    maxZ = Math.max(maxZ, p.z)
  }
  return { minX, maxX, minZ, maxZ }
}

/** Zoom and centre of the plan. `centre` null means the whole network, centred. */
export interface Viewport {
  zoom: number
  centre: Point | null
}

export const ZOOM_MIN = 1
export const ZOOM_MAX = 4
const ZOOM_STEP = 1.5

export const FIT: Viewport = { zoom: 1, centre: null }

export function zoomIn(vp: Viewport): Viewport {
  return { ...vp, zoom: Math.min(ZOOM_MAX, vp.zoom * ZOOM_STEP) }
}

export function zoomOut(vp: Viewport): Viewport {
  const zoom = Math.max(ZOOM_MIN, vp.zoom / ZOOM_STEP)
  return { zoom, centre: zoom === ZOOM_MIN ? null : vp.centre }
}

/**
 * The SVG viewBox for a viewport. The aspect is kept by the caller (`preserveAspectRatio` meet), so the
 * plan scales uniformly. `pad` adds margin in world blocks so nodes at the edge are not clipped.
 */
export function viewBox(b: Bounds, vp: Viewport, pad: number): string {
  const width = Math.max(1, b.maxX - b.minX) + pad * 2
  const height = Math.max(1, b.maxZ - b.minZ) + pad * 2
  const cx = vp.centre?.x ?? (b.minX + b.maxX) / 2
  const cz = vp.centre?.z ?? (b.minZ + b.maxZ) / 2
  const w = width / vp.zoom
  const h = height / vp.zoom
  return [cx - w / 2, cz - h / 2, w, h].map((v) => round(v)).join(" ")
}

/** A point at a percentage of a sampled path, measured along its length (not by sample index). */
export function pointAlong(samples: readonly Point[], pct: number): Point | null {
  if (samples.length === 0) return null
  if (samples.length === 1) return samples[0]
  const total = pathLength(samples)
  if (total === 0) return samples[0]
  const target = (Math.min(100, Math.max(0, pct)) / 100) * total
  let walked = 0
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i]
    const step = Math.hypot(b.x - a.x, b.z - a.z)
    if (walked + step >= target && step > 0) {
      const f = (target - walked) / step
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }
    }
    walked += step
  }
  return samples[samples.length - 1]
}

export function pathLength(samples: readonly Point[]): number {
  let total = 0
  for (let i = 1; i < samples.length; i++) total += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z)
  return total
}

/** SVG `points` attribute for a segment's samples, in world X/Z. */
export function polyline(seg: Pick<Segment, "samples">): string {
  return seg.samples.map((p) => `${round(p.x)},${round(p.z)}`).join(" ")
}

function round(v: number) {
  return Math.round(v * 100) / 100
}
