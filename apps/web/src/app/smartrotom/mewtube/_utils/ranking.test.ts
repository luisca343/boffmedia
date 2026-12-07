import { describe, expect, it } from "vitest"
import { RANKING_SIZE, inRankOrder, rankedIds } from "./ranking"

describe("rankedIds", () => {
  it("keeps the server order, drops repeats and caps the list", () => {
    const items = ["a", "b", "a", "c", "d", "e", "f"].map((videoId) => ({ videoId }))
    expect(rankedIds(items)).toEqual(["a", "b", "c", "d", "e"])
    expect(rankedIds(items)).toHaveLength(RANKING_SIZE)
  })

  it("is empty for an empty ranking", () => {
    expect(rankedIds([])).toEqual([])
  })
})

describe("inRankOrder", () => {
  it("follows the ranking, not YouTube's order, and skips missing videos", () => {
    const videos = [{ id: "b" }, { id: "a" }]
    expect(inRankOrder(["a", "x", "b"], videos, (v) => v.id).map((v) => v.id)).toEqual(["a", "b"])
  })
})
