/**
 * Viewport -> PC coordinates for `position: fixed` children of `.pc-app`.
 *
 * `.pc-app` is a container and (in game) zoomed, which makes it the containing block
 * of its fixed descendants: `left/top` are then measured from its box in its own
 * unzoomed pixels. Hit-testing (`elementFromPoint`) keeps using the raw client coords.
 */
export interface PcPoint {
  x: number
  y: number
}

export function pcZoom(root: Element): number {
  const raw = getComputedStyle(root).getPropertyValue("--pc-zoom")
  const z = parseFloat(raw)
  return Number.isFinite(z) && z > 0 ? z : 1
}

export function toPcCoords(clientX: number, clientY: number): PcPoint {
  if (typeof document === "undefined") return { x: clientX, y: clientY }
  const root = document.querySelector(".pc-app")
  if (!root) return { x: clientX, y: clientY }
  const rect = root.getBoundingClientRect()
  const zoom = pcZoom(root)
  return { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom }
}

/** The PC's own size in its unzoomed pixels: what fixed children can be placed within. */
export function pcViewport(): { w: number; h: number } {
  const root = typeof document === "undefined" ? null : document.querySelector(".pc-app")
  if (!root) {
    return typeof window === "undefined" ? { w: 1280, h: 800 } : { w: window.innerWidth, h: window.innerHeight }
  }
  const rect = root.getBoundingClientRect()
  const zoom = pcZoom(root)
  return { w: rect.width / zoom, h: rect.height / zoom }
}
