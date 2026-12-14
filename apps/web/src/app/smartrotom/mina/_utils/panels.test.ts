import { describe, expect, it } from "vitest"
import { claimList, dropsView, foundCounts, groupRounds, mergePages, pageRounds } from "./panels"

const rewards = [
  { id: 1, itemId: "minecraft:coal", name: "Carbón", type: "mineral", value: 10 },
  { id: 2, itemId: "minecraft:gold_ingot", name: "Oro", type: "mineral", value: 200 },
  { id: 3, itemId: "minecraft:apple", name: "Manzana", type: "comida", value: 5 },
]

describe("groupRounds", () => {
  const history = {
    "7": [
      { id: 7, itemId: "minecraft:coal", itemName: "Carbón", value: 10, date: "2026-12-10T10:00:00Z" },
      { id: 7, itemId: "minecraft:gold_ingot", itemName: "Oro", value: 200, date: "2026-12-10T10:00:00Z" },
    ],
    "9": [{ id: 9, itemId: null, itemName: null, value: null, date: "2026-12-11T10:00:00Z" }],
    "8": [{ id: 8, itemId: "minecraft:apple", itemName: "Manzana", value: 5, date: "2026-12-10T12:00:00Z" }],
  }
  it("lists rounds newest first and sums the points", () => {
    const rounds = groupRounds(history)
    expect(rounds.map((r) => r.gameId)).toEqual([9, 8, 7])
    expect(rounds[2].points).toBe(210)
  })
  it("keeps a round with no finds but drops its null row", () => {
    const empty = groupRounds(history)[0]
    expect(empty.finds).toEqual([])
    expect(empty.points).toBe(0)
  })
  it("handles missing history", () => {
    expect(groupRounds(undefined)).toEqual([])
    expect(groupRounds({})).toEqual([])
  })
  it("counts finds by itemId, ignoring null rows", () => {
    expect(foundCounts(history)).toEqual({ "minecraft:coal": 1, "minecraft:gold_ingot": 1, "minecraft:apple": 1 })
  })
})

describe("claimList", () => {
  it("groups by item, sums quantities and sorts by type then reward order", () => {
    const list = claimList(
      [
        { itemId: "minecraft:apple", type: "comida", amount: 2 },
        { itemId: "minecraft:gold_ingot", type: "mineral" },
        { itemId: "minecraft:coal", type: "mineral", amount: 3 },
        { itemId: "minecraft:coal", type: "mineral" },
      ],
      rewards,
    )
    expect(list.lines.map((l) => l.itemId)).toEqual(["minecraft:coal", "minecraft:gold_ingot", "minecraft:apple"])
    expect(list.lines[0].qty).toBe(4)
    expect(list.total).toBe(7)
    expect(list.distinct).toBe(3)
    expect(list.boxes).toBe(1)
  })
  it("puts an item missing from the table last, named by its id", () => {
    const list = claimList([{ itemId: "mod:thing", type: "raro" }, { itemId: "minecraft:coal", type: "mineral" }], rewards)
    expect(list.lines.map((l) => l.itemId)).toEqual(["minecraft:coal", "mod:thing"])
    expect(list.lines[1].name).toBe("thing")
  })
  it("needs a box per 27 distinct items", () => {
    const many = Array.from({ length: 28 }, (_, i) => ({ itemId: `x:${i}`, type: "t" }))
    expect(claimList(many, []).boxes).toBe(2)
    expect(claimList(many.slice(0, 27), []).boxes).toBe(1)
    expect(claimList([], rewards).boxes).toBe(0)
  })
})

describe("dropsView", () => {
  it("counts types in table order and lists everything for a null chip", () => {
    const v = dropsView(rewards, null, null)
    expect(v.types).toEqual([
      { type: "mineral", count: 2 },
      { type: "comida", count: 1 },
    ])
    expect(v.listed).toHaveLength(3)
    expect(v.selectedId).toBe(1)
  })
  it("keeps the selection while it is still listed", () => {
    expect(dropsView(rewards, "mineral", 2).selectedId).toBe(2)
  })
  it("falls back to the first listed when the selection is filtered out", () => {
    expect(dropsView(rewards, "comida", 2).selectedId).toBe(3)
  })
  it("has no selection when nothing is listed", () => {
    expect(dropsView(rewards, "nope", 1).selectedId).toBeNull()
    expect(dropsView(undefined, null, null).listed).toEqual([])
  })
})

describe("pageRounds / mergePages", () => {
  const game = (id: number) => [{ id, itemId: "teras:gema", itemName: "Gema", value: 10, date: "2026-01-01T10:00:00Z" }]
  const pageOf = (...ids: number[]) => Object.fromEntries(ids.map((id) => [String(id), game(id)]))

  it("cuts the extra round and points the cursor at the last one shown", () => {
    const page = pageRounds(pageOf(30, 29, 28), 2)
    expect(page.rounds.map((r) => r.gameId)).toEqual([30, 29])
    expect(page.hasMore).toBe(true)
    expect(page.nextBefore).toBe(29)
  })

  it("has no more when the page is not over the limit", () => {
    const page = pageRounds(pageOf(5, 4), 2)
    expect(page.hasMore).toBe(false)
    expect(page.rounds).toHaveLength(2)
  })

  it("an empty or missing page has no rounds and no cursor", () => {
    expect(pageRounds({}, 10)).toEqual({ rounds: [], hasMore: false, nextBefore: null })
    expect(pageRounds(undefined, 10).nextBefore).toBeNull()
  })

  it("merges pages in order without listing a round twice", () => {
    const merged = mergePages([pageOf(30, 29, 28), pageOf(29, 28, 27)], 2)
    expect(merged.map((r) => r.gameId)).toEqual([30, 29, 28])
  })
})
