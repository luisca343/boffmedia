import type { Insets, MapPoint, Transform, Viewport } from "../_types/map"

/** Pairs a flattened `path` (x0 z0 x1 z1 …) into points. An odd trailing value is ignored. */
export function pathPoints(path: readonly number[]): MapPoint[] {
  const points: MapPoint[] = []
  for (let i = 0; i + 1 < path.length; i += 2) points.push({ x: path[i], z: path[i + 1] })
  return points
}

/** The part of the viewport no overlay covers. */
export function safeArea(viewport: Viewport, insets: Insets) {
  return {
    x: insets.left,
    y: insets.top,
    width: Math.max(1, viewport.width - insets.left - insets.right),
    height: Math.max(1, viewport.height - insets.top - insets.bottom),
  }
}

/**
 * Fits the bounding box of `points` into `safe` with one uniform scale and centres it there.
 * Empty input centres the origin, so an empty map still draws a stable frame.
 */
export function fitTransform(points: readonly MapPoint[], safe: { x: number; y: number; width: number; height: number }, padding = 24): Transform {
  const inner = { width: Math.max(1, safe.width - padding * 2), height: Math.max(1, safe.height - padding * 2) }
  if (points.length === 0) {
    return { scale: 1, originX: 0, originZ: 0, dx: safe.x + safe.width / 2, dy: safe.y + safe.height / 2 }
  }
  const xs = points.map((p) => p.x)
  const zs = points.map((p) => p.z)
  const minX = Math.min(...xs)
  const minZ = Math.min(...zs)
  const spanX = Math.max(...xs) - minX
  const spanZ = Math.max(...zs) - minZ
  const scale = Math.min(spanX ? inner.width / spanX : Infinity, spanZ ? inner.height / spanZ : Infinity, 8)
  const finite = Number.isFinite(scale) ? scale : 1
  const drawnW = spanX * finite
  const drawnH = spanZ * finite
  return {
    scale: finite,
    originX: minX,
    originZ: minZ,
    dx: safe.x + padding + (inner.width - drawnW) / 2,
    dy: safe.y + padding + (inner.height - drawnH) / 2,
  }
}

export function toScreen(p: MapPoint, t: Transform): { x: number; y: number } {
  return { x: (p.x - t.originX) * t.scale + t.dx, y: (p.z - t.originZ) * t.scale + t.dy }
}

/** Screen polyline for a flattened path, ready for an SVG `points` attribute. */
export function pathToPoints(path: readonly number[], t: Transform): string {
  return pathPoints(path)
    .map((p) => toScreen(p, t))
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ")
}

/** Straight-line blocks between two plan points, rounded. */
export function blocksBetween(a: MapPoint, b: MapPoint): number {
  return Math.round(Math.hypot(b.x - a.x, b.z - a.z))
}
