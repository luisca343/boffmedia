/**
 * The map's maths, pure. A view is `{cx, cz, s}`: the world point at the centre of the
 * element and the scale in pixels per block. Offsets (`ox`, `oy`) are pixels from the
 * element's centre — the map is positioned with `calc(50% + Npx)`, so it never needs the
 * element's own size to place anything, only to decide what fits.
 */

export interface Pt {
  x: number
  z: number
}
export interface View {
  cx: number
  cz: number
  s: number
}
export interface Size {
  w: number
  h: number
}
export interface Offset {
  ox: number
  oy: number
}

export const MIN_ZOOM = 0.03
export const MAX_ZOOM = 0.55
/** One tap of the zoom buttons. */
export const ZOOM_STEP = 1.3
/** One notch of the mouse wheel. */
export const WHEEL_STEP = 1.15

export const clampZoom = (s: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, s))

export const project = (p: Pt, v: View): Offset => ({ ox: (p.x - v.cx) * v.s, oy: (p.z - v.cz) * v.s })

/**
 * The view that fits every point with a margin. The margin is capped at 36 % of the
 * element so a small map (the game window) still gets a usable scale. The centre is nudged
 * toward the world's west by 22 px so nothing hides under the zoom controls.
 */
export function frame(pts: Pt[], size: Size, mx: number, my: number): View {
  let x0 = Infinity
  let x1 = -Infinity
  let z0 = Infinity
  let z1 = -Infinity
  for (const p of pts) {
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    z0 = Math.min(z0, p.z)
    z1 = Math.max(z1, p.z)
  }
  const mxx = Math.min(mx, size.w * 0.36)
  const myy = Math.min(my, size.h * 0.36)
  const s = clampZoom(Math.min((size.w - mxx) / Math.max(1, x1 - x0), (size.h - myy) / Math.max(1, z1 - z0)))
  return { cx: (x0 + x1) / 2 + 22 / s, cz: (z0 + z1) / 2, s }
}

/** Zoom keeping the world point under the pointer where it is (wheel). */
export function zoomAt(v: View, factor: number, pointer: Offset): View {
  const s = clampZoom(v.s * factor)
  return {
    cx: v.cx + pointer.ox / v.s - pointer.ox / s,
    cz: v.cz + pointer.oy / v.s - pointer.oy / s,
    s,
  }
}

/** Zoom about the centre (the zoom buttons). */
export const zoomBy = (v: View, factor: number): View => ({ ...v, s: clampZoom(v.s * factor) })

/** Drag: the world moves with the pointer, so the centre moves the other way. `k` undoes any CSS scale. */
export function pan(v: View, dxPx: number, dyPx: number, k: number): View {
  return { cx: v.cx - dxPx / k / v.s, cz: v.cz - dyPx / k / v.s, s: v.s }
}

/** Fare rings: the first of these radii that sits at least 64 px from the next. */
export function ringStep(s: number): number {
  return [500, 1000, 2000, 4000].find((n) => n * s >= 64) ?? 4000
}

/** Ring radii that are still on screen, at most eight. */
export function ringRadii(s: number, size: Size): number[] {
  const step = ringStep(s)
  const out: number[] = []
  for (let i = 1; i <= 8; i++) {
    const r = i * step
    if (r * s > Math.hypot(size.w, size.h)) break
    out.push(r)
  }
  return out
}

/** SVG path of a circle (two arcs). */
export const circlePath = (x: number, z: number, r: number) =>
  `M${x - r} ${z}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/** Is the offset inside the element, `mx`/`my` pixels from its edges? */
export const inside = (p: Offset, size: Size, mx: number, my: number) =>
  Math.abs(p.ox) <= size.w / 2 - mx && Math.abs(p.oy) <= size.h / 2 - my

const apart = (a: Offset, b: Offset, dx: number, dy: number) => Math.abs(a.ox - b.ox) < dx && Math.abs(a.oy - b.oy) < dy

/** Where a ring's fare label goes: up and to the right of the origin, if it fits and nothing is there. */
export function ringLabel(origin: Pt, r: number, v: View, size: Size, taken: Offset[]): Offset | null {
  const p = project({ x: origin.x + r * 0.42, z: origin.z - r * 0.9075 }, v)
  if (!inside(p, size, 30, 12)) return null
  return taken.some((q) => apart(p, q, 62, 24)) ? null : p
}

/** Where the «reach» label goes: the first of eight compass angles on the ring where it fits. */
export function reachLabel(origin: Pt, r: number, v: View, size: Size, taken: Offset[]): Offset | null {
  const roomy = v.s >= 0.075
  for (const a of [135, 45, 225, 315, 90, 180, 270, 0]) {
    const p = project({ x: origin.x + r * Math.sin((a * Math.PI) / 180), z: origin.z - r * Math.cos((a * Math.PI) / 180) }, v)
    if (inside(p, size, roomy ? 90 : 44, 18) && !taken.some((q) => apart(p, q, roomy ? 104 : 62, 24))) return p
  }
  return null
}

export type LabelSide = "right" | "left" | null

export interface PlacedPin extends Offset {
  id: string
  /** Off screen: drawn as an edge arrow pointing toward the stop. */
  off: boolean
  /** Arrow rotation in degrees (0 = pointing up). */
  deg: number
  /** Side the name label opens on. Null: no side is clear, so the name is left out (the code and the aria label still name the stop). */
  side: LabelSide
}

export interface StopMark extends Pt {
  id: string
  /** The label text. Without it the id stands in, so the label measures a little narrower. */
  name?: string
}

export interface PlacedMap {
  pins: PlacedPin[]
  /** Rows the scale bar is lifted from its corner (0 = its usual place). */
  scaleRow: number
}

interface Rect {
  x0: number
  x1: number
  y0: number
  y1: number
}
const rectAt = (c: Offset, hw: number, hh: number): Rect => ({ x0: c.ox - hw, x1: c.ox + hw, y0: c.oy - hh, y1: c.oy + hh })
const meets = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

/** A stop's code plate (three letters): 46 px wide, 24 tall. */
const PLATE_HW = 23
const PLATE_HH = 12
/** Gap between a plate and its name label; the label is 22 px tall. */
const LABEL_GAP = 6
const LABEL_HH = 11
/** The name is 12 px semibold, about 7.5 px a letter, plus padding and border. */
const labelWidth = (name: string) => Math.ceil(name.length * 7.5) + 16

/** Each row the scale bar is lifted from its corner. */
export const SCALE_ROW_PX = 44
/** The scale bar's box in a row: bottom-left, 12 px in from the edges, 150 px wide. */
export function scaleRect(size: Size, row: number): Rect {
  const x0 = -size.w / 2 + 12
  const y1 = size.h / 2 - 12 - row * SCALE_ROW_PX
  return { x0, x1: x0 + 150, y0: y1 - 40, y1 }
}

/**
 * Place every stop: on its spot when it is on screen, otherwise pinned to the nearest edge
 * as an arrow. Edge arrows never stack on each other, on an on-screen pin, or on the scale
 * bar, the compass or the player: a crowded edge opens a second and third row inward.
 *
 * On-screen name labels never cover another stop's code, the player or the scale bar: each
 * opens on its preferred side, then the other, and is left out when neither side is clear.
 * The selected stop is placed first, so its label wins a contest. The scale bar lifts a row
 * when a pin sits on its corner.
 */
export function placeMap(stops: StopMark[], v: View, size: Size, player: Offset, selectedId: string | null = null): PlacedMap {
  const hw = size.w / 2 - 30
  const hwR = size.w / 2 - 78 // the right edge keeps clear of the controls
  const hh = size.h / 2 - 22
  const pins: PlacedPin[] = stops.map((s) => {
    const p = project(s, v)
    const lim = p.ox > 0 ? hwR : hw
    const off = Math.abs(p.ox) > lim || Math.abs(p.oy) > hh
    if (!off) return { id: s.id, ox: p.ox, oy: p.oy, off, deg: 0, side: null }
    const k = Math.min(lim / Math.max(1, Math.abs(p.ox)), hh / Math.max(1, Math.abs(p.oy)))
    return { id: s.id, ox: p.ox * k, oy: p.oy * k, off, deg: Math.round((Math.atan2(p.oy, p.ox) * 180) / Math.PI + 90), side: null }
  })
  const boxes = pins.filter((q) => !q.off).map((q) => ({ ox: q.ox, oy: q.oy, w: 20, h: 13 }))
  boxes.push(
    { ox: -size.w / 2 + 76, oy: size.h / 2 - 28, w: 66, h: 18 }, // scale bar
    { ox: -size.w / 2 + 34, oy: -size.h / 2 + 34, w: 18, h: 18 }, // north
    { ox: player.ox, oy: player.oy, w: 20, h: 20 }, // the player
  )
  const hits = (x: number, y: number) => boxes.some((o) => Math.abs(o.ox - x) < o.w + 27 && Math.abs(o.oy - y) < o.h + 11)
  for (const q of pins.filter((p) => p.off)) {
    const horiz = Math.abs(Math.abs(q.oy) - hh) < 1
    const bx = q.ox
    const by = q.oy
    search: for (let row = 0; row < 3; row++) {
      for (let i = 0; i <= 28; i++) {
        const d = i % 2 ? (i + 1) / 2 : -i / 2
        const x = horiz ? Math.max(-hw, Math.min(hwR, bx + d * 18)) : bx - Math.sign(bx) * row * 58
        const y = horiz ? by - Math.sign(by) * row * 25 : Math.max(-hh, Math.min(hh, by + d * 11))
        if (!hits(x, y)) {
          q.ox = x
          q.oy = y
          break search
        }
      }
    }
    boxes.push({ ox: q.ox, oy: q.oy, w: 26, h: 10 })
  }

  // The scale bar: the lowest row whose box clears every on-screen plate and the player.
  const plates = pins.filter((p) => !p.off).map((p) => rectAt(p, PLATE_HW, PLATE_HH))
  const playerBox = rectAt(player, 10, 10)
  let scaleRow = 0
  for (let row = 0; row < 3; row++) {
    const r = scaleRect(size, row)
    if (!plates.some((p) => meets(p, r)) && !meets(playerBox, r)) {
      scaleRow = row
      break
    }
  }

  // Name labels, greedily: each one must clear every plate, the player, the scale bar and the labels already placed.
  const obstacles: Rect[] = [...plates, playerBox, scaleRect(size, scaleRow)]
  const nameOf = new Map(stops.map((s) => [s.id, s.name ?? s.id] as const))
  const order = pins.filter((p) => !p.off).sort((a, b) => (a.id === selectedId ? -1 : b.id === selectedId ? 1 : 0))
  for (const p of order) {
    const w = labelWidth(nameOf.get(p.id) ?? p.id)
    const prefer: LabelSide[] = p.ox > size.w * 0.16 ? ["left", "right"] : ["right", "left"]
    for (const side of prefer) {
      const x0 = side === "right" ? p.ox + PLATE_HW + LABEL_GAP : p.ox - PLATE_HW - LABEL_GAP - w
      const box: Rect = { x0, x1: x0 + w, y0: p.oy - LABEL_HH, y1: p.oy + LABEL_HH }
      if (!obstacles.some((o) => meets(o, box))) {
        p.side = side
        obstacles.push(box)
        break
      }
    }
  }
  return { pins, scaleRow }
}

/** The pins alone (see `placeMap`). */
export function placePins(stops: StopMark[], v: View, size: Size, player: Offset): PlacedPin[] {
  return placeMap(stops, v, size, player).pins
}

/** Scale bar: the first round distance that draws at least 56 px. */
export function scaleBar(s: number): { blocks: number; px: number } {
  const blocks = [250, 500, 1000, 2000, 4000, 8000].find((n) => n * s >= 56) ?? 8000
  return { blocks, px: Math.round(blocks * s) }
}

/** Grid: cell size in px and the background offset that keeps the lines on world coordinates. */
export function gridCell(v: View, size: Size): { cell: number; x: number; y: number } {
  const cell = ([250, 500, 1000, 2000].find((n) => n * v.s >= 24) ?? 2000) * v.s
  const off = (a: number) => ((a % cell) + cell) % cell
  return { cell, x: off(size.w / 2 - v.cx * v.s), y: off(size.h / 2 - v.cz * v.s) }
}

/**
 * Where a region's name goes: under its southernmost point, if that fits and no stop's code
 * plate sits under it. `taken` are the on-screen pins; `name` sizes the label.
 */
export function regionLabel(points: Pt[], v: View, size: Size, taken: Offset[] = [], name = ""): Offset | null {
  if (!points.length) return null
  let sx = 0
  let zmax = -Infinity
  for (const p of points) {
    sx += p.x
    zmax = Math.max(zmax, p.z)
  }
  const p = project({ x: sx / points.length, z: zmax }, v)
  if (!inside(p, size, 50, 26)) return null
  const at = { ox: p.ox, oy: p.oy + 7 }
  const box = rectAt(at, Math.max(40, name.length * 6), 14)
  if (taken.some((q) => meets(box, rectAt(q, PLATE_HW, PLATE_HH)))) return null
  return at
}
