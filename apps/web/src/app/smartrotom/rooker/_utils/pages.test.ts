import { describe, expect, it } from "vitest"
import { mergeById } from "./pages"

const page = (...ids: number[]) => ({ items: ids.map((id) => ({ id, v: `p${id}` })) })

describe("mergeById", () => {
  it("returns an empty list for no pages", () => {
    expect(mergeById(undefined)).toEqual([])
    expect(mergeById([])).toEqual([])
  })

  it("keeps the order across pages", () => {
    expect(mergeById([page(5, 4), page(3, 2)]).map((p) => p.id)).toEqual([5, 4, 3, 2])
  })

  it("drops an id repeated on a later page and keeps the first", () => {
    const first = { items: [{ id: 2, v: "first" }] }
    const second = { items: [{ id: 2, v: "second" }, { id: 1, v: "x" }] }
    const out = mergeById([first, second])
    expect(out).toEqual([
      { id: 2, v: "first" },
      { id: 1, v: "x" },
    ])
  })

  it("drops a duplicate inside one page", () => {
    expect(mergeById([page(1, 1, 2)]).map((p) => p.id)).toEqual([1, 2])
  })

  it("allows empty pages", () => {
    expect(mergeById([page(), page(1), page()]).map((p) => p.id)).toEqual([1])
  })
})
