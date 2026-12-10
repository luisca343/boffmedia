import { describe, expect, it } from "vitest"
import { artBox, DENSE, fitBoard, FIT_STEPS, rowsHeight, type BoardFit } from "./boardFit"

/** Board bodies measured from the boards (css px). */
const BODY_1440 = { w: 980, h: 640 }
const BODY_854 = { w: 566, h: 318 }
const BODY_200 = { w: 288, h: 239 }

/** Tiles per rarity group, rarest first, for the readings under test: few rare, many common. */
const SPREAD: Record<number, number[]> = {
  8: [1, 1, 2, 2, 2],
  24: [1, 3, 5, 7, 8],
  60: [3, 6, 11, 18, 22],
  150: [4, 10, 24, 50, 62],
}
const spread = (n: number): number[] => SPREAD[n]

const total = (sizes: number[]) => sizes.reduce((a, b) => a + b, 0)

/** The geometry a step would use, read back from a fit computed for another count. */
function heightAt(sizes: number[], w: number, stepIndex: number): number {
  const narrow = w < 700
  const s = FIT_STEPS[stepIndex]
  const tight = narrow && s.step === 56
  return rowsHeight(sizes, w, {
    step: s.step,
    th: tight ? 58 : s.th,
    tg: s.step >= 64 ? 6 : 4,
    gg: narrow ? (tight ? 2 : 5) : 8,
    lw: narrow ? 100 : 128,
  })
}

function expectLargestStep(fit: BoardFit, sizes: number[], body: { w: number; h: number }) {
  expect(fit.used).toBeLessThanOrEqual(body.h)
  // Every row step larger than the chosen one was tried and does not fit; past 40 px, none fits.
  const tried = fit.layout === "rows" ? FIT_STEPS.findIndex((s) => s.step === fit.step) : FIT_STEPS.length
  for (let i = 0; i < tried; i++) expect(heightAt(sizes, body.w, i)).toBeGreaterThan(body.h)
}

describe("fitBoard", () => {
  it("B-29: 8 spawns at 1440 take the 96 px step with name and %", () => {
    const sizes = spread(8)
    const fit = fitBoard(sizes, BODY_1440.w, BODY_1440.h)
    expect(total(sizes)).toBe(8)
    expect(fit).toMatchObject({ step: 96, txt: 2, layout: "rows", hidden: 0 })
    expect(fit.used).toBeLessThanOrEqual(BODY_1440.h)
  })

  it("B-30: 24 spawns get a larger step at 1440 than at 854, and both fit", () => {
    const sizes = spread(24)
    const wide = fitBoard(sizes, BODY_1440.w, BODY_1440.h)
    const narrow = fitBoard(sizes, BODY_854.w, BODY_854.h)
    expect(wide.step).toBeGreaterThan(narrow.step)
    expect(wide.used).toBeLessThanOrEqual(BODY_1440.h)
    expect(narrow.used).toBeLessThanOrEqual(BODY_854.h)
    expect(wide.hidden).toBe(0)
    expect(narrow.hidden).toBe(0)
  })

  it("B-28: 60 spawns at 854 fit with the largest step that fits", () => {
    const sizes = spread(60)
    const fit = fitBoard(sizes, BODY_854.w, BODY_854.h)
    expect(fit.hidden).toBe(0)
    expect(total(fit.sizes)).toBe(60)
    expectLargestStep(fit, sizes, BODY_854)
  })

  it("B-31: 60 spawns at 200 % zoom fill the body with no scroll", () => {
    // Sixty 40 px tiles cannot all be drawn in 288x239 css px, so the thin rows end in a «+N» cell.
    const fit = fitBoard(spread(60), BODY_200.w, BODY_200.h)
    expect(fit.used).toBeLessThanOrEqual(BODY_200.h)
    expect(fit.layout).toBe("dense")
    expect(fit.hidden).toBeGreaterThan(0)
  })

  it("B-32: 150 spawns at 854 go dense, hide the overflow behind «+N» and still fit", () => {
    const fit = fitBoard(spread(150), BODY_854.w, BODY_854.h)
    expect(fit.layout).toBe("dense")
    expect(fit.step).toBe(DENSE.step)
    expect(fit.hidden).toBeGreaterThan(0)
    expect(fit.used).toBeLessThanOrEqual(BODY_854.h)
    expect(total(fit.sizes) + fit.hidden).toBe(150)
  })

  it("B-33: shrinking 60 spawns to 8 brings the larger step back", () => {
    const crowded = fitBoard(spread(60), BODY_854.w, BODY_854.h)
    const few = fitBoard(spread(8), BODY_854.w, BODY_854.h)
    expect(few.step).toBeGreaterThan(crowded.step)
    expectLargestStep(few, spread(8), BODY_854)
  })

  it("the flat sample board has no label column", () => {
    const fit = fitBoard([12], BODY_1440.w, BODY_1440.h, { flat: true })
    expect(fit.lw).toBe(0)
    const dense = fitBoard([400], BODY_854.w, BODY_854.h, { flat: true })
    expect(dense.lw).toBe(0)
  })

  it("narrow bodies and dense rows keep a 100 px label column for the two-line rarity name", () => {
    expect(fitBoard(spread(8), BODY_854.w, BODY_854.h).lw).toBe(100)
    expect(fitBoard(spread(150), BODY_854.w, BODY_854.h).lw).toBe(100)
    expect(fitBoard([400, 400, 400, 400, 400], BODY_1440.w, BODY_1440.h).lw).toBe(100)
    expect(fitBoard(spread(8), BODY_1440.w, BODY_1440.h).lw).toBe(128)
  })

  it("an empty board takes the largest step", () => {
    expect(fitBoard([], BODY_854.w, BODY_854.h)).toMatchObject({ step: 96, used: 0, hidden: 0 })
  })
})

describe("artBox", () => {
  it("leaves 88 x 73 for the art at 96 px, and 61 high with a second name line", () => {
    const fit = fitBoard(spread(8), BODY_1440.w, BODY_1440.h)
    expect(artBox(fit, false)).toEqual([88, 73])
    expect(artBox(fit, true)).toEqual([88, 61])
  })

  it("gives the whole box to the art when a tile shows no text", () => {
    expect(artBox({ step: 40, th: 40, txt: 0 }, false)).toEqual([32, 32])
  })
})
