import { describe, it, expect } from "vitest"
import { standings } from "./standings"

describe("standings", () => {
  const rows = [
    { n: "a", p: 10 },
    { n: "b", p: 30 },
    { n: "c", p: 20 },
    { n: "d", p: 20 },
    { n: "e", p: 0 },
  ]

  it("ranks by the metric, best first, independent of input order", () => {
    const r = standings(rows, (x) => x.p)
    expect(rows.map((x) => r.get(x))).toEqual([4, 1, 2, 2, 5])
  })

  it("keeps the full-list rank when the caller later filters", () => {
    const r = standings(rows, (x) => x.p)
    const searched = rows.filter((x) => x.n === "a")
    expect(r.get(searched[0])).toBe(4)
  })

  it("handles an empty list", () => {
    expect(standings([], () => 0).size).toBe(0)
  })
})
