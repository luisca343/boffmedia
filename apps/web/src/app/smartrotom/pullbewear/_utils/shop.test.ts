import { describe, expect, it } from "vitest"
import type { PbCollection, PbGarment } from "../_types"
import { ALL_COLLECTIONS, accentInk, daysLeft, onSale, filterGarments, fmtMoney, groupBySlot, normalize } from "./shop"

const collections: PbCollection[] = [
  { id: "inv", name: "Invierno en Teras", accent: "#2447D6", saleState: "on", daysLeft: 25, saleEnd: null },
  { id: "bas", name: "Básicos", accent: "#111111", saleState: "on", daysLeft: null, saleEnd: null },
]
const garment = (id: string, slot: PbGarment["slot"], name: string, collectionId: string, ref = ""): PbGarment => ({
  id, slot, name, collectionId, ref, description: "", price: 100, asset: id,
})
const garments = [
  garment("g1", "cabeza", "Gorro de lana", "inv", "Capitán Nieve"),
  garment("g2", "torso", "Jersey", "inv"),
  garment("g3", "pies", "Botas", "bas"),
]

describe("shop", () => {
  it("filters by slot and by collection", () => {
    expect(filterGarments(garments, collections, "torso", ALL_COLLECTIONS, "").map((g) => g.id)).toEqual(["g2"])
    expect(filterGarments(garments, collections, "todo", "bas", "").map((g) => g.id)).toEqual(["g3"])
    expect(filterGarments(garments, collections, "todo", ALL_COLLECTIONS, "")).toHaveLength(3)
  })

  it("searches name, ref and collection, ignoring accents and case", () => {
    const ids = (q: string) => filterGarments(garments, collections, "todo", ALL_COLLECTIONS, q).map((g) => g.id)
    expect(ids("GORRO")).toEqual(["g1"])
    expect(ids("capitan")).toEqual(["g1"])
    expect(ids("basicos")).toEqual(["g3"])
    expect(ids("invierno")).toEqual(["g1", "g2"])
    expect(ids("zzz")).toEqual([])
  })

  it("normalizes accents", () => {
    expect(normalize("  CAPITÁN ")).toBe("capitan")
  })

  it("counts days left live from saleEnd, else the server figure, null off-sale", () => {
    const now = new Date("2026-12-14T12:00:00Z").getTime()
    expect(daysLeft({ ...collections[0], saleEnd: "2026-12-20T12:00:00Z" }, now)).toBe(6)
    expect(daysLeft(collections[0], now)).toBe(25)
    expect(daysLeft(collections[1], now)).toBeNull()
    expect(daysLeft({ ...collections[0], saleState: "ended" }, now)).toBeNull()
  })

  it("groups by slot in shop order, keeping empty slots", () => {
    const groups = groupBySlot(garments)
    expect(groups.map((g) => g.slot)).toEqual(["cabeza", "torso", "piernas", "pies"])
    expect(groups[2].items).toEqual([])
    expect(groups[3].items[0].id).toBe("g3")
  })

  it("formats money with a thin space and the rouble sign", () => {
    expect(fmtMoney(1240)).toBe("1\u202f240\u00a0₽")
    expect(fmtMoney(5)).toBe("5\u00a0₽")
  })

  it("picks a readable ink for an accent", () => {
    expect(accentInk("#2447D6")).toBe("#FFFFFF")
    expect(accentInk("#FFE14D")).toBe("#111111")
    expect(accentInk("nope")).toBe("#FFFFFF")
  })

  it("says whether a collection is on sale", () => {
    expect(onSale(collections[0])).toBe(true)
    expect(onSale({ ...collections[0], saleState: "ended" })).toBe(false)
    expect(onSale(undefined)).toBe(false)
  })
})
