/**
 * The book's layout, as a pure function of the stage's measured size.
 *
 * Four modes, each a FIXED geometry that the stage then scales with `transform`:
 *
 *   wide     two 620×690 pages, the desktop reading size
 *   narrow   two 456×640 pages, a laptop or a narrow window
 *   compact  two 388×404 pages — the in-game window (854×480 minus the RotomNav is 854×432)
 *   phone    ONE page, 362 wide (336 / 320 / 296 on narrower phones), the book is flattened
 *
 * Ported from the design's `logic.js` (layout choice and the scale rule). No DOM access: the
 * hook `useBookLayout` measures the stage and feeds the numbers here.
 */

export type LayoutMode = "wide" | "narrow" | "compact" | "phone"

export interface Geo {
  /** Page width, px. */
  pw: number
  /** Page height, px. */
  ph: number
  /** Height of the bottom bar, px. */
  bar: number
  /** Width of one edge tab, px (0 on phone: no edge tabs). */
  tab: number
}

/** The fixed geometry of each mode. `phone.pw` is the widest case; see `phonePageWidth`. */
export const GEO: Record<LayoutMode, Geo> = {
  wide: { pw: 620, ph: 690, bar: 60, tab: 40 },
  narrow: { pw: 456, ph: 640, bar: 56, tab: 34 },
  compact: { pw: 388, ph: 404, bar: 44, tab: 26 },
  phone: { pw: 362, ph: 716, bar: 64, tab: 0 },
}

/**
 * How many rows fit on one leaf, per mode. `circ` = circuits per Sellos leaf, `pasos` = next
 * steps on the index right leaf.
 */
export interface Capacity {
  logros: number
  sellos: number
  cronica: number
  combates: number
  circ: number
  pasos: number
}

export const POR: Record<LayoutMode, Capacity> = {
  wide: { logros: 9, sellos: 9, cronica: 8, combates: 10, circ: 3, pasos: 5 },
  narrow: { logros: 8, sellos: 9, cronica: 7, combates: 9, circ: 3, pasos: 5 },
  compact: { logros: 6, sellos: 6, cronica: 5, combates: 7, circ: 2, pasos: 3 },
  phone: { logros: 9, sellos: 8, cronica: 8, combates: 10, circ: 2, pasos: 5 },
}

/**
 * What a Sellos leaf can hold, in px at the mode's natural size (the stage scales it afterwards).
 * Measured on the real leaf: `cap` = the room under the leaf title, `total` = what the running
 * total + bar of the FIRST leaf takes out of it, `head` = one group heading, `row` / `rowLarge` =
 * one row of seals (normal / the larger Competiciones seals), `cols` / `colsLarge` = seals per row.
 */
export interface SellosFit {
  cap: number
  total: number
  head: number
  row: number
  rowLarge: number
  cols: number
  colsLarge: number
}

export const SELLOS: Record<LayoutMode, SellosFit> = {
  wide: { cap: 540, total: 70, head: 49, row: 79, rowLarge: 142, cols: 8, colsLarge: 3 },
  narrow: { cap: 505, total: 60, head: 47, row: 75, rowLarge: 132, cols: 8, colsLarge: 3 },
  compact: { cap: 275, total: 44, head: 30, row: 64, rowLarge: 100, cols: 8, colsLarge: 3 },
  phone: { cap: 560, total: 46, head: 46, row: 83, rowLarge: 140, cols: 4, colsLarge: 3 },
}

export interface BookLayout {
  mode: LayoutMode
  /** The geometry in force (on a narrow phone `pw` is already the reduced page width). */
  geo: Geo
  pageWidth: number
  /** Phone narrower than 344 px: the class ladder on Identidad does not fit and is dropped. */
  hideLadder: boolean
  /** The `transform: scale()` the stage applies to the spread. */
  scale: number
  /** The book keeps its size and the stage scrolls (scale would have dropped under 0.95). */
  scrolls: boolean
}

export interface LayoutOptions {
  /** Height of the visitor bar above the stage, px (0 for the owner). */
  visitorBar?: number
}

/** Page width on a phone: the page shrinks in steps rather than the text. */
export function phonePageWidth(w: number): number {
  if (w < 344) return 296
  if (w < 360) return 320
  if (w < 386) return 336
  return 362
}

/** The mode for a stage of `w`×`h`. Before the first measure (0×0) the book assumes `wide`. */
export function modeFor(w: number, h: number, visitorBar = 0): LayoutMode {
  if (!w || !h) return "wide"
  if (w < h * 0.85) return "phone"
  if (w >= 1320 && h >= 790) return "wide"
  if (w >= 954 && h - visitorBar >= 691) return "narrow"
  if (w >= 810) return "compact"
  return "phone"
}

/**
 * The layout for a stage `w`×`h` px.
 *
 * Scale: the biggest layout that still fits at 95 % or more (never above 1.5). Below that the
 * book keeps its natural size (scale ≤ 1, fitted to the width only) and the stage scrolls.
 *
 * In `compact` the desk margin above and below the book is 4 px, not the 14+14 the other modes
 * carry (open issue OI-1): the in-game stage is 854×432, and with the full margin the book would
 * fit at 0.898 and flip the in-game window into scroll mode.
 */
export function layoutFor(w: number, h: number, opts: LayoutOptions = {}): BookLayout {
  const visitorBar = opts.visitorBar ?? 0
  const mode = modeFor(w, h, visitorBar)
  const phone = mode === "phone"

  let geo = GEO[mode]
  if (phone && w) geo = { ...geo, pw: phonePageWidth(w) }

  const base: BookLayout = {
    mode,
    geo,
    pageWidth: geo.pw,
    hideLadder: phone && !!w && w < 344,
    scale: 1,
    scrolls: false,
  }
  if (!w || !h) return base

  const bookW = geo.pw * (phone ? 1 : 2) + geo.tab * 2 + 24
  const bookH = geo.ph + (mode === "compact" ? 4 : 28)
  const fitW = w / bookW
  const fitH = (h - geo.bar - visitorBar) / bookH

  let scale = Math.min(1.5, fitW, fitH)
  let scrolls = false
  if (scale < 0.95) {
    scale = Math.min(1, fitW)
    scrolls = true
  }

  return { ...base, scale: Math.round(scale * 1000) / 1000, scrolls }
}
