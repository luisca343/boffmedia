import { describe, expect, it } from "vitest"
import { caption, groupBySweet, isBattleOnly, palShort, paletteGroup, trayModel } from "./variants"

describe("trayModel", () => {
  it("Unown (28) at 1440 takes two rows and ends with «Ver las 28»", () => {
    const m = trayModel(28, 0, { rows: 2, cell: 44, width: 442 })
    expect(m.cols).toBe(8)
    expect(m.capacity).toBe(16)
    expect(m.overflow).toBe(true)
    expect(m.visible).toHaveLength(14)
  })
  it("keeps the picked one visible", () => {
    const m = trayModel(28, 20, { rows: 2, cell: 44, width: 442 })
    expect(m.visible).toContain(20)
    expect(m.visible).toHaveLength(14)
  })
  it("Alcremie (72) at 854 is one row and overflows", () => {
    const m = trayModel(72, 3, { rows: 1, cell: 36, width: 266 })
    expect(m.overflow).toBe(true)
    expect(m.visible.length).toBe(m.capacity - 2)
  })
  it("six or fewer carry names and fit without overflow at 1440", () => {
    const m = trayModel(4, 1, { rows: 2, cell: 44, width: 442 })
    expect(m.overflow).toBe(false)
    expect(m.visible).toEqual([0, 1, 2, 3])
  })
  it("a single item still reports one row", () => {
    expect(trayModel(1, 0, { rows: 2, cell: 44, width: 442 }).rows).toBe(1)
  })
})

describe("caption", () => {
  it("names the state", () => {
    expect(caption("form", "A").key).toBe("tray.captionForm")
    expect(caption("gender", "Hembra", { sameAsMale: true }).key).toBe("tray.captionGenderSame")
    expect(caption("gender", "Hembra").key).toBe("tray.captionGender")
    expect(caption("form", "Mega X", { battleOnly: true }).key).toBe("tray.captionFormBattle")
    expect(caption("palette", "Zombi", { noArt: true }).key).toBe("tray.captionPaletteNoArt")
  })
})

describe("palettes by sweet", () => {
  it("reads the sweet from the key", () => {
    expect(paletteGroup("strawberry_vanilla_cream")).toBe("strawberry")
    expect(paletteGroup("shiny")).toBeNull()
    expect(palShort("strawberry_vanilla_cream")).toBe("Vanilla Cream")
  })
  it("groups 72 palettes into the 8 sweets", () => {
    const sweets = ["strawberry", "star", "ribbon", "love", "flower", "clover", "berry", "pumpkin"]
    const keys = Array.from({ length: 72 }, (_, i) => `${sweets[i % 8]}_flavour${i}`)
    const groups = groupBySweet(keys, (k) => k)
    expect(groups).toHaveLength(8)
    expect(groups.every((g) => g.sweet !== null)).toBe(true)
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(72)
  })
  it("battle-only follows the temp tag", () => {
    expect(isBattleOnly(["temp", "mega"])).toBe(true)
    expect(isBattleOnly(undefined)).toBe(false)
  })
})
