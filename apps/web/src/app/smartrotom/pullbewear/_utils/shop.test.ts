import { describe, expect, it } from "vitest"
import type { PbCollection, PbGarment } from "../_types"
import { emptyLook, missingTotal, summarize, wear, wornGarments } from "./probador"
import { ALL_COLLECTIONS, ARCHIVE, accentInk, isArchived, daysLeft, onSale, filterGarments, fmtMoney, groupBySlot, normalize } from "./shop"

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

  it("keeps ended collections out of the main grid and lists them under Archivo", () => {
    const cols: PbCollection[] = [...collections, { id: "old", name: "Verano", accent: "#E4572E", saleState: "ended", daysLeft: null, saleEnd: null }]
    const all = [...garments, garment("g9", "torso", "Camisa", "old")]
    expect(filterGarments(all, cols, "todo", ALL_COLLECTIONS, "").map((g) => g.id)).toEqual(["g1", "g2", "g3"])
    expect(filterGarments(all, cols, "todo", ARCHIVE, "").map((g) => g.id)).toEqual(["g9"])
    expect(filterGarments(all, cols, "torso", ARCHIVE, "").map((g) => g.id)).toEqual(["g9"])
    expect(isArchived(cols[2])).toBe(true)
    expect(isArchived(cols[0])).toBe(false)
    expect(isArchived(undefined)).toBe(false)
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

describe("probador", () => {
  const catalogue = {
    collections: [...collections, { id: "old", name: "Verano", accent: "#E4572E", saleState: "ended" as const, daysLeft: null, saleEnd: null }],
    garments: [...garments, { ...garment("g4", "piernas", "Falda", "old"), price: 50 }, { ...garment("g5", "piernas", "Vaqueros", "bas"), price: 70 }],
  }

  it("wears one garment per slot and clears it", () => {
    const a = wear(emptyLook(), "torso", "g2")
    expect(a.torso).toBe("g2")
    expect(wear(a, "torso", "g2")).toBe(a)
    expect(wear(a, "torso", null).torso).toBeNull()
  })

  it("lists worn garments in body order and drops unknown or misfiled ids", () => {
    const look = { ...emptyLook(), pies: "g3", cabeza: "g1", torso: "nope", piernas: "g2" }
    expect(wornGarments(look, catalogue.garments).map((g) => g.id)).toEqual(["g1", "g3"])
  })

  it("sums only what is worn, not owned and on sale", () => {
    const look = { ...emptyLook(), cabeza: "g1", torso: "g2", piernas: "g5" }
    expect(missingTotal(look, new Set(), catalogue)).toBe(270)
    expect(missingTotal(look, new Set(["g1", "g5"]), catalogue)).toBe(100)
    expect(missingTotal(look, new Set(["g1", "g2", "g5"]), catalogue)).toBe(0)
  })

  it("does not charge for a piece that is no longer on sale", () => {
    const look = { ...emptyLook(), piernas: "g4" }
    const s = summarize(look, new Set(), catalogue)
    expect(s.worn).toBe(1)
    expect(s.missing).toEqual([])
    expect(s.total).toBe(0)
    expect(s.archived.map((g) => g.id)).toEqual(["g4"])
  })

  it("lists an archived piece apart only while it is not owned", () => {
    const look = { ...emptyLook(), piernas: "g4", cabeza: "g1" }
    expect(summarize(look, new Set(["g4"]), catalogue).archived).toEqual([])
    expect(summarize(look, new Set(), catalogue).archived.map((g) => g.id)).toEqual(["g4"])
    expect(summarize(look, new Set(), catalogue).total).toBe(100)
  })

  it("an empty look is worth nothing", () => {
    expect(summarize(emptyLook(), new Set(), catalogue)).toEqual({ worn: 0, owned: 0, missing: [], archived: [], total: 0 })
  })
})
