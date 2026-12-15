import { describe, expect, it } from "vitest"
import {
  ArcadeInventoryItem,
  LootboxItemConfig,
  type ArcadeInventoryResponse,
} from "@boffmedia/shared"
import type { ResolvedBox } from "./inventory"
import { albumProgress, boxContents, levelOf, pctFormat } from "./album"

const cfg = (id: string, weight: number, rarity: LootboxItemConfig.rarity): LootboxItemConfig => ({
  id,
  weight,
  rarity,
  type: "item",
  data: "",
  amount: 1,
})

const box: ResolvedBox = {
  id: "trainer_box",
  name: "Caja de Entrenador",
  image: "",
  description: "",
  theme: "red",
  items: [
    cfg("potion", 60, LootboxItemConfig.rarity.COMMON),
    cfg("antidote", 30, LootboxItemConfig.rarity.UNCOMMON),
    cfg("revive", 8, LootboxItemConfig.rarity.EPIC),
    cfg("masterball", 2, LootboxItemConfig.rarity.LEGENDARY),
  ],
  odds: [],
}

let n = 0
const entry = (over: Partial<ArcadeInventoryItem>): ArcadeInventoryItem => {
  n += 1
  return {
    id: n,
    uuid: "u",
    itemId: "potion",
    itemData: "",
    itemType: "item",
    amount: 1,
    rarity: ArcadeInventoryItem.rarity.COMMON,
    sourceType: "arcade",
    used: 0,
    createdAt: "2026-07-12T12:00:00.000Z",
    ...over,
  }
}

const inv = (items: ArcadeInventoryItem[]): ArcadeInventoryResponse => ({
  items,
  groupedItems: {} as ArcadeInventoryResponse["groupedItems"],
  rawItems: items,
})

describe("boxContents", () => {
  it("gives every item a share of the box that sums to 100", () => {
    const { items } = boxContents(box, undefined)
    expect(items).toHaveLength(4)
    expect(items.reduce((s, i) => s + i.pct, 0)).toBeCloseTo(100, 6)
    expect(items.find((i) => i.id === "potion")?.pct).toBeCloseTo(60, 6)
  })

  it("orders rarest first and groups rows Legendario to Común", () => {
    const { items, rows } = boxContents(box, undefined)
    expect(items.map((i) => i.id)).toEqual(["masterball", "revive", "antidote", "potion"])
    expect(rows.map((r) => r.level)).toEqual([5, 4, 2, 1])
    expect(rows.reduce((s, r) => s + r.pct, 0)).toBeCloseTo(100, 6)
    expect(rows[0].pct).toBeCloseTo(2, 6)
  })

  it("sums merged entries of the same item into one found count", () => {
    const { items } = boxContents(
      box,
      inv([entry({ itemId: "potion", amount: 3 }), entry({ itemId: "potion", amount: 2, used: 2 })]),
    )
    expect(items.find((i) => i.id === "potion")?.foundCount).toBe(5)
    expect(items.find((i) => i.id === "antidote")?.foundCount).toBe(0)
  })

  it("ignores entries that did not come out of an arcade box", () => {
    const { items } = boxContents(
      box,
      inv([entry({ itemId: "revive", sourceType: "daily_reward" }), entry({ itemId: "revive", sourceType: "mina" })]),
    )
    expect(items.find((i) => i.id === "revive")?.foundCount).toBe(0)
  })
})

describe("levelOf and pctFormat", () => {
  it("numbers the tiers 1 to 5 and falls back to 1", () => {
    expect(levelOf("legendary")).toBe(5)
    expect(levelOf("common")).toBe(1)
    expect(levelOf(undefined)).toBe(1)
  })

  it("keeps one decimal under ten percent only", () => {
    expect(pctFormat(3.2).maximumFractionDigits).toBe(1)
    expect(pctFormat(45).maximumFractionDigits).toBe(0)
  })
})

describe("albumProgress", () => {
  const other: ResolvedBox = {
    ...box,
    id: "evolution_box",
    items: [cfg("sun_stone", 70, LootboxItemConfig.rarity.COMMON), cfg("moon_stone", 30, LootboxItemConfig.rarity.RARE)],
  }

  it("counts distinct found items per box and overall", () => {
    const progress = albumProgress(
      [box, other],
      inv([
        entry({ itemId: "potion", amount: 3 }),
        entry({ itemId: "potion", amount: 2, used: 2 }),
        entry({ itemId: "moon_stone" }),
      ]),
    )
    expect(progress.boxes).toEqual([
      { boxId: "trainer_box", found: 1, total: 4 },
      { boxId: "evolution_box", found: 1, total: 2 },
    ])
    expect(progress.found).toBe(2)
    expect(progress.total).toBe(6)
  })

  it("never counts the daily prize or items from other sources", () => {
    const progress = albumProgress(
      [box],
      inv([
        entry({ itemId: "vulpix", itemType: "pokemon", sourceType: "daily_reward" }),
        entry({ itemId: "revive", sourceType: "daily_reward" }),
      ]),
    )
    expect(progress.found).toBe(0)
    expect(progress.total).toBe(4)
  })

  it("is empty-handed without an inventory", () => {
    expect(albumProgress([box], undefined)).toEqual({
      boxes: [{ boxId: "trainer_box", found: 0, total: 4 }],
      found: 0,
      total: 4,
    })
  })
})
