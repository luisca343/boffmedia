/**
 * The Inicio board fit rule: the largest tile step at which every tile fits the board body with
 * no scroll. Pure, so the numbers can be tested without a browser.
 *
 * Steps run from 96 px down to 40 px. Past 40 px the rows go "dense" (a thin gutter label per
 * rarity); past that the last tiles wait behind one "+N más" row under the last rarity, which opens the full list.
 */

/** What a tile shows under its art: 2 = name and %, 1 = the % only, 0 = nothing. */
export type TileText = 0 | 1 | 2

export type FitStep = { step: number; th: number; txt: TileText }

export const FIT_STEPS: readonly FitStep[] = [
  { step: 96, th: 110, txt: 2 },
  { step: 80, th: 96, txt: 2 },
  { step: 64, th: 70, txt: 1 },
  { step: 56, th: 64, txt: 1 },
  { step: 48, th: 48, txt: 0 },
  { step: 40, th: 40, txt: 0 },
]

/** The last resort: 40 px tiles, tight gaps, a 100 px label that wraps to two lines. */
export const DENSE: FitStep & { tg: number; gg: number; lw: number } = { step: 40, th: 40, txt: 0, tg: 2, gg: 1, lw: 100 }

/** The «+N más» row after the last rarity row: its own row, this tall (the gap above it is a normal row gap). */
export const MORE_H = 28

/** A board narrower than this body width (css px) uses the tighter gaps and label column. */
export const NARROW_BELOW = 700

export type Geometry = {
  step: number
  /** Tile height. */
  th: number
  txt: TileText
  /** Gap between tiles. */
  tg: number
  /** Half the space between two rarity rows (the rule sits in the middle). */
  gg: number
  /** Width of the row label column; 0 for the flat sample board. */
  lw: number
}

export type BoardFit = Geometry & {
  layout: "rows" | "dense"
  /** Tiles dropped behind the «+N más» row. */
  hidden: number
  /** Tiles shown per rarity group. */
  sizes: number[]
  /** Height the rows use; never above the body height. */
  used: number
}

function geometry(step: FitStep, narrow: boolean, flat: boolean): Geometry {
  const tight = narrow && step.step === 56
  return {
    step: step.step,
    th: tight ? 58 : step.th,
    txt: step.txt,
    tg: step.step >= 64 ? 6 : 4,
    gg: narrow ? (tight ? 2 : 5) : 8,
    lw: flat ? 0 : narrow ? 100 : 128,
  }
}

/** Height of the groups as rows: each group wraps inside the width left of its label. */
export function rowsHeight(sizes: readonly number[], width: number, g: Pick<Geometry, "step" | "th" | "tg" | "gg" | "lw">): number {
  const cols = Math.max(1, Math.floor((width - g.lw + g.tg) / (g.step + g.tg)))
  let h = 0
  sizes.forEach((n, i) => {
    const rows = Math.ceil(n / cols)
    const y = h + (i ? 2 * g.gg + 1 : 0)
    h = y + rows * g.th + (rows - 1) * g.tg
  })
  return h
}

/**
 * Picks the step for `sizes` (tiles per rarity group, rarest first) in a body of W by H.
 * `flat` is the sample board: one group, no row labels.
 */
export function fitBoard(sizes: readonly number[], width: number, height: number, options: { flat?: boolean } = {}): BoardFit {
  const flat = Boolean(options.flat)
  const narrow = width < NARROW_BELOW
  for (const step of FIT_STEPS) {
    const g = geometry(step, narrow, flat)
    const used = rowsHeight(sizes, width, g)
    if (used <= height) return { ...g, layout: "rows", hidden: 0, sizes: [...sizes], used }
  }
  const dense: Geometry = { ...DENSE, lw: flat ? 0 : DENSE.lw }
  const whole = rowsHeight(sizes, width, dense)
  if (whole <= height) return { ...dense, layout: "dense", hidden: 0, sizes: [...sizes], used: whole }
  // Drop tiles from the last group until the rows plus the «+N más» row fit.
  const shown = [...sizes]
  let hidden = 0
  let used = whole
  while (shown.length) {
    used = rowsHeight(shown, width, dense) + 2 * dense.gg + 1 + MORE_H
    if (used <= height) break
    const last = shown.length - 1
    if (shown[last] > 1) {
      shown[last]--
      hidden++
    } else if (shown.length > 1) {
      hidden += shown[last]
      shown.pop()
    } else {
      break
    }
  }
  return { ...dense, layout: "dense", hidden, sizes: shown, used }
}

/**
 * The art area of a tile: what is left of its box after the padding and the text lines.
 * A regional or long name takes a 12 px second line out of the art (`sub`).
 */
export function artBox(fit: Pick<Geometry, "step" | "th" | "txt">, sub: boolean): [number, number] {
  const text = fit.txt === 2 ? 29 + (sub ? 12 : 0) : fit.txt === 1 ? 15 : 0
  return [fit.step - 8, fit.th - 8 - text]
}
