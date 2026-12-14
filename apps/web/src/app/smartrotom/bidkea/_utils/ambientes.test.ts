import { describe, expect, it } from "vitest"
import type { BidkeaAmbiente } from "../_hooks/apiTypes"
import { ambienteOf, featuredAmbiente, priceAmbiente } from "./ambientes"

const ambiente = (slug: string, rows: [string, number][], featured = false): BidkeaAmbiente => ({
  slug,
  name: slug,
  description: "",
  featured,
  room: { w: 4, d: 3 },
  rows: rows.map(([piece, qty], i) => ({ n: i + 1, slug: piece, name: piece.toUpperCase(), description: "", qty })),
  tags: [],
  bounds: { min: [0, 0, 0], max: [4, 3, 3] },
  still: { width: 960, height: 640 },
})

describe("ambientes", () => {
  it("sums today's prices by quantity and leaves out a piece taken off sale", () => {
    const priced = priceAmbiente(ambiente("salita", [["sofa", 1], ["lamp", 2], ["gone", 1]]), [
      { slug: "sofa", price: 300 },
      { slug: "lamp", price: 50 },
    ])
    expect(priced.count).toBe(3)
    expect(priced.total).toBe(400)
    expect(priced.lines.map((line) => [line.row.slug, line.piece ? line.total : null])).toEqual([
      ["sofa", 300],
      ["lamp", 100],
      ["gone", null],
    ])
  })

  it("features the marked ambiente, else the first, else none", () => {
    const a = ambiente("a", [["sofa", 1]])
    const b = ambiente("b", [["lamp", 1]], true)
    expect(featuredAmbiente([a, b])?.slug).toBe("b")
    expect(featuredAmbiente([a])?.slug).toBe("a")
    expect(featuredAmbiente([])).toBeNull()
  })

  it("finds the first ambiente a piece stands in", () => {
    const list = [ambiente("a", [["sofa", 1]]), ambiente("b", [["sofa", 1], ["lamp", 1]])]
    expect(ambienteOf(list, "sofa")?.slug).toBe("a")
    expect(ambienteOf(list, "lamp")?.slug).toBe("b")
    expect(ambienteOf(list, "mesa")).toBeNull()
  })
})
