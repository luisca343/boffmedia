import { describe, expect, it } from "vitest"
import {
  MAX_QTY, addManyToCesta, addToCesta, cestaCount, cestaTotal, isAffordable, remainingAfter, removeFromCesta, revalidateCesta,
  setCestaQty, shortBy,
} from "./cesta"

const catalogue = [
  { slug: "piano", price: 1150 },
  { slug: "sofa", price: 300 },
]

describe("cesta", () => {
  it("adds a new line and merges into an existing one", () => {
    let lines = addToCesta([], "piano")
    lines = addToCesta(lines, "sofa", 2)
    lines = addToCesta(lines, "piano", 3)
    expect(lines).toEqual([{ slug: "piano", qty: 4 }, { slug: "sofa", qty: 2 }])
  })

  it("caps a line at 99 however it gets there", () => {
    expect(addToCesta([{ slug: "piano", qty: 98 }], "piano", 5)).toEqual([{ slug: "piano", qty: MAX_QTY }])
    expect(addToCesta([], "piano", 500)).toEqual([{ slug: "piano", qty: MAX_QTY }])
    expect(setCestaQty([{ slug: "piano", qty: 1 }], "piano", 120)).toEqual([{ slug: "piano", qty: MAX_QTY }])
  })

  it("treats a missing or odd quantity as one", () => {
    expect(addToCesta([], "piano", 0)).toEqual([{ slug: "piano", qty: 1 }])
    expect(addToCesta([], "piano", Number.NaN)).toEqual([{ slug: "piano", qty: 1 }])
  })

  it("sets, removes and ignores unknown lines without mutating", () => {
    const lines = [{ slug: "piano", qty: 2 }]
    expect(setCestaQty(lines, "piano", 5)).toEqual([{ slug: "piano", qty: 5 }])
    expect(setCestaQty(lines, "piano", 0)).toEqual([])
    expect(setCestaQty(lines, "ghost", 3)).toEqual(lines)
    expect(removeFromCesta(lines, "piano")).toEqual([])
    expect(lines).toEqual([{ slug: "piano", qty: 2 }])
  })

  it("revalidates against the catalogue: gone pieces drop, the rest is kept", () => {
    const lines = [{ slug: "piano", qty: 2 }, { slug: "gone", qty: 1 }]
    const result = revalidateCesta(lines, catalogue)
    expect(result.lines).toEqual([{ slug: "piano", qty: 2 }])
    expect(result.dropped).toEqual(["gone"])
  })

  it("returns the same array when revalidation changes nothing", () => {
    const lines = [{ slug: "piano", qty: 2 }]
    const result = revalidateCesta(lines, catalogue)
    expect(result.lines).toBe(lines)
    expect(result.dropped).toEqual([])
  })

  it("clamps and merges stored lines while revalidating", () => {
    const result = revalidateCesta([{ slug: "piano", qty: 90 }, { slug: "piano", qty: 90 }, { slug: "sofa", qty: 0 }], catalogue)
    expect(result.lines).toEqual([{ slug: "piano", qty: MAX_QTY }, { slug: "sofa", qty: 1 }])
  })

  it("totals at live prices and counts pieces", () => {
    const lines = [{ slug: "piano", qty: 2 }, { slug: "sofa", qty: 3 }]
    expect(cestaTotal(lines, catalogue)).toBe(2 * 1150 + 3 * 300)
    expect(cestaTotal([{ slug: "gone", qty: 4 }], catalogue)).toBe(0)
    expect(cestaCount(lines)).toBe(5)
  })

  it("knows what the balance can afford, what remains and what is missing", () => {
    expect(isAffordable(1000, 1000)).toBe(true)
    expect(isAffordable(1001, 1000)).toBe(false)
    expect(isAffordable(0, 1000)).toBe(false)
    expect(isAffordable(100, null)).toBe(false)
    expect(remainingAfter(300, 1000)).toBe(700)
    expect(remainingAfter(1300, 1000)).toBeNull()
    expect(remainingAfter(300, undefined)).toBeNull()
    expect(shortBy(1300, 1000)).toBe(300)
    expect(shortBy(300, 1000)).toBe(0)
    expect(shortBy(300, null)).toBeNull()
  })

  it("adds many at once with their quantities and names the pieces it skips", () => {
    const { lines, skipped } = addManyToCesta(
      [{ slug: "piano", qty: 1 }],
      [
        { slug: "piano", qty: 2, name: "Piano" },
        { slug: "sofa", qty: 1, name: "Sofá" },
        { slug: "lamp", qty: 3, name: "Lámpara" },
      ],
      catalogue,
    )
    expect(lines).toEqual([{ slug: "piano", qty: 3 }, { slug: "sofa", qty: 1 }])
    expect(skipped).toEqual(["Lámpara"])
  })
})
