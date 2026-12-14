import { describe, expect, it } from "vitest"
import type { PbCatalogue, PbCollection, PbGarment, PbSet } from "../_types"
import { emptyLook, missingTotal, summarize } from "./probador"
import { filterSets, isBuyable, isComplete, missingIds, missingListPrice, missingPrice, priceMissing, setOfGarment, setsOf } from "./sets"

const collections: PbCollection[] = [
  { id: "per", name: "Personajes", accent: "#808080", saleState: "on", daysLeft: null, saleEnd: null },
  { id: "old", name: "Archivo", accent: "#111111", saleState: "ended", daysLeft: null, saleEnd: null },
]
const garment = (id: string, slot: PbGarment["slot"], price: number, collectionId = "per"): PbGarment => ({
  id, slot, name: id, collectionId, ref: "", description: "", price, asset: id,
})
// List 120 + 200 + 90 = 410, set 330: shares 95 + 165 + 70 (the server's rule, rounded to 5, remainder on the dearest).
const garments = [garment("h", "cabeza", 120), garment("t", "torso", 200), garment("l", "piernas", 90), garment("solo", "pies", 50), garment("oh", "cabeza", 100, "old")]
const luffy: PbSet = {
  id: "luffy", collectionId: "per", name: "Conjunto Luffy", ref: "OP", price: 330,
  items: [{ garmentId: "h", share: 95 }, { garmentId: "t", share: 165 }, { garmentId: "l", share: 70 }],
}
const archived: PbSet = { id: "arch", collectionId: "old", name: "Archivo", ref: "", price: 100, items: [{ garmentId: "oh", share: 100 }] }
const catalogue: PbCatalogue = { collections, garments, sets: [luffy, archived] }
const byId = new Map(garments.map((g) => [g.id, g]))
const none = new Set<string>()

describe("sets", () => {
  it("reads sets from a server that does not send them", () => {
    expect(setsOf(undefined)).toEqual([])
    expect(setsOf({})).toEqual([])
    expect(setOfGarment([luffy], "t")?.id).toBe("luffy")
    expect(setOfGarment([luffy], "solo")).toBeUndefined()
  })

  it("prices what is missing at the shares and shows what the set saves", () => {
    expect(missingIds(luffy, new Set(["h"]))).toEqual(["t", "l"])
    expect(missingPrice(luffy, none)).toBe(330)
    expect(missingPrice(luffy, new Set(["h"]))).toBe(235)
    expect(missingListPrice(luffy, new Set(["h"]), byId)).toBe(290)
    expect(missingPrice(luffy, new Set(["h", "t", "l"]))).toBe(0)
  })

  it("is complete only when every piece is owned, and buyable only while on sale", () => {
    expect(isComplete(luffy, new Set(["h", "t"]))).toBe(false)
    expect(isComplete(luffy, new Set(["h", "t", "l"]))).toBe(true)
    expect(isComplete({ ...luffy, items: [] }, none)).toBe(false)
    expect(isBuyable(luffy, collections[0], none)).toBe(true)
    expect(isBuyable(luffy, collections[0], new Set(["h", "t", "l"]))).toBe(false)
    expect(isBuyable(archived, collections[1], none)).toBe(false)
  })

  it("filters by collection and by accent-insensitive search", () => {
    expect(filterSets([luffy, archived], collections, "old", "todas", "").map((s) => s.id)).toEqual(["arch"])
    expect(filterSets([luffy, archived], collections, "todas", "todas", "CONJUNTO").map((s) => s.id)).toEqual(["luffy"])
    expect(filterSets([luffy], collections, "todas", "todas", "personajes")).toHaveLength(1)
    // Ended collections leave the main list and live under Archivo.
    expect(filterSets([luffy, archived], collections, "todas", "todas", "").map((s) => s.id)).toEqual(["luffy"])
    expect(filterSets([luffy, archived], collections, "archivo", "todas", "").map((s) => s.id)).toEqual(["arch"])
  })

  describe("priceMissing mirrors the server's set rule", () => {
    it("charges shares when the pieces being bought complete the set", () => {
      expect(priceMissing(["h", "t", "l"], none, catalogue)).toBe(330)
      expect(priceMissing(["t", "l"], new Set(["h"]), catalogue)).toBe(235)
    })
    it("charges list prices while a piece is still missing", () => {
      expect(priceMissing(["h", "t"], none, catalogue)).toBe(320)
    })
    it("never discounts a set whose collection is not on sale, nor a garment outside a set", () => {
      expect(priceMissing(["oh"], none, catalogue)).toBe(100)
      expect(priceMissing(["solo"], none, catalogue)).toBe(50)
    })
    it("feeds the Probador's total", () => {
      const look = { ...emptyLook(), cabeza: "h", torso: "t", piernas: "l" }
      expect(summarize(look, none, catalogue).total).toBe(330)
      expect(missingTotal(look, new Set(["h"]), catalogue)).toBe(235)
    })
  })
})
