import { describe, expect, it } from "vitest"
import {
  ArcadeInventoryItem,
  LootboxItemConfig,
  type ArcadeInventoryResponse,
  type LootboxBoxConfig,
  type LootboxConfigEntity,
} from "@boffmedia/shared"
import { boxAccent, deliveryIds, isDeliverable, objetosStacks, ownedBoxes, pickBox, remaining, resolveBoxes, totalBoxesOwned } from "./inventory"

/** What the API really sends for `originalIds`: numbers, though the generated model says strings. */
const wireIds = (...ids: number[]) => ids as unknown as string[]

let id = 0
function invItem(over: Partial<ArcadeInventoryItem> = {}): ArcadeInventoryItem {
  id += 1
  return {
    id,
    uuid: "u",
    itemId: "potion",
    itemData: "",
    itemType: "item",
    amount: 1,
    rarity: ArcadeInventoryItem.rarity.COMMON,
    sourceType: "lootbox",
    used: 0,
    createdAt: "2026-07-12T12:00:00.000Z",
    ...over,
  }
}

const inventory = (items: ArcadeInventoryItem[]): ArcadeInventoryResponse => ({
  items,
  groupedItems: {} as ArcadeInventoryResponse["groupedItems"],
  rawItems: items,
})

const boxConfig = (id: string, theme = "blue"): LootboxBoxConfig => ({
  id,
  name: id,
  image: "",
  description: "",
  theme,
  items: [],
})

describe("remaining", () => {
  // `used` is an int count here, not a boolean flag — the arcade spends items partially.
  it("subtracts the used count from the amount", () => {
    expect(remaining(invItem({ amount: 5, used: 2 }))).toBe(3)
  })

  it("treats a missing used count as zero", () => {
    expect(remaining(invItem({ amount: 5, used: 0 }))).toBe(5)
  })

  it("is zero when fully spent", () => {
    expect(remaining(invItem({ amount: 3, used: 3 }))).toBe(0)
  })

  it("can go negative if the server over-counted, which callers must clamp", () => {
    expect(remaining(invItem({ amount: 1, used: 4 }))).toBe(-3)
  })
})

describe("ownedBoxes", () => {
  const boxes = [boxConfig("battle_box"), boxConfig("starter_box")]

  it("keys on the box ids the config declares, not a hardcoded name map", () => {
    const inv = inventory([invItem({ itemId: "battle_box", amount: 2 })])
    expect(ownedBoxes(inv, boxes)).toEqual({ battle_box: 2 })
  })

  it("sums duplicate rows of the same box", () => {
    const inv = inventory([
      invItem({ itemId: "battle_box", amount: 2 }),
      invItem({ itemId: "battle_box", amount: 3, used: 1 }),
    ])
    expect(ownedBoxes(inv, boxes)).toEqual({ battle_box: 4 })
  })

  it("clamps an over-spent row to zero instead of subtracting from the total", () => {
    const inv = inventory([
      invItem({ itemId: "battle_box", amount: 2 }),
      invItem({ itemId: "battle_box", amount: 1, used: 4 }),
    ])
    expect(ownedBoxes(inv, boxes)).toEqual({ battle_box: 2 })
  })

  it("ignores inventory rows that are not boxes", () => {
    const inv = inventory([invItem({ itemId: "potion", amount: 9 })])
    expect(ownedBoxes(inv, boxes)).toEqual({})
  })

  it("is empty rather than throwing on a missing inventory", () => {
    expect(ownedBoxes(undefined, boxes)).toEqual({})
  })
})

describe("totalBoxesOwned", () => {
  it("sums every box count", () => {
    expect(totalBoxesOwned({ battle_box: 2, starter_box: 3 })).toBe(5)
  })
  it("is zero when nothing is owned", () => {
    expect(totalBoxesOwned({})).toBe(0)
  })
})

describe("objetosStacks", () => {
  const boxes = [boxConfig("battle_box")]

  it("excludes unopened boxes: they belong on the Cajas screen", () => {
    const inv = inventory([invItem({ itemId: "battle_box", amount: 1 }), invItem({ itemId: "potion", amount: 1 })])
    expect(objetosStacks(inv, boxes).map((s) => s.itemId)).toEqual(["potion"])
  })

  it("keeps a fully delivered item listed with nothing left to deliver", () => {
    const inv = inventory([invItem({ itemId: "potion", amount: 2, used: 2 })])
    const [stack] = objetosStacks(inv, boxes)
    expect(stack).toMatchObject({ itemId: "potion", total: 2, remaining: 0, deliverIds: [] })
  })

  it("keeps a partially delivered item and its remaining units", () => {
    const inv = inventory([invItem({ itemId: "potion", amount: 5, used: 2 })])
    expect(objetosStacks(inv, boxes)[0]).toMatchObject({ total: 5, remaining: 3 })
  })

  it("delivers EVERY row of a merged stack, not just the first (originalIds)", () => {
    const merged = invItem({ id: 40, itemId: "potion", amount: 3, originalIds: wireIds(40, 41, 42) })
    const inv = inventory([merged])
    expect(objetosStacks(inv, boxes)[0].deliverIds).toEqual([40, 41, 42])
  })

  it("sends every row id of every marked merged stack in one list", () => {
    const inv = inventory([
      invItem({ id: 10, itemId: "potion", amount: 3, originalIds: wireIds(10, 11, 12) }),
      invItem({ id: 20, itemId: "ball", amount: 2, originalIds: wireIds(20, 21) }),
      invItem({ id: 30, itemId: "unmarked", amount: 1, originalIds: wireIds(30) }),
    ])
    const marked = objetosStacks(inv, boxes).filter((s) => s.itemId !== "unmarked")
    expect(deliveryIds(marked).sort((a, b) => a - b)).toEqual([10, 11, 12, 20, 21])
  })

  it("accepts originalIds as the generated model types them (strings)", () => {
    const inv = inventory([invItem({ id: 5, itemId: "potion", originalIds: ["5", "6"] })])
    expect(objetosStacks(inv, boxes)[0].deliverIds).toEqual([5, 6])
  })

  it("falls back to the row id when the API sends no originalIds", () => {
    const inv = inventory([invItem({ id: 77, itemId: "potion", amount: 1 })])
    expect(objetosStacks(inv, boxes)[0].deliverIds).toEqual([77])
  })

  it("sums rows of the same item into one stack and joins their ids once", () => {
    const inv = inventory([
      invItem({ id: 1, itemId: "potion", amount: 2, originalIds: wireIds(1, 2) }),
      invItem({ id: 3, itemId: "potion", amount: 1, used: 1, originalIds: wireIds(3) }),
      invItem({ id: 4, itemId: "potion", amount: 4, originalIds: wireIds(2, 4) }),
    ])
    const stacks = objetosStacks(inv, boxes)
    expect(stacks).toHaveLength(1)
    expect(stacks[0]).toMatchObject({ total: 7, remaining: 6 })
    expect(stacks[0].deliverIds).toEqual([1, 2, 4])
  })

  it("splits Pokémon by item data", () => {
    const inv = inventory([
      invItem({ itemId: "Vulpix", itemType: "pokemon", itemData: "form:alolan" }),
      invItem({ itemId: "Vulpix", itemType: "pokemon", itemData: "" }),
    ])
    expect(objetosStacks(inv, boxes)).toHaveLength(2)
  })

  it("lists chests but never as deliverable", () => {
    const inv = inventory([invItem({ itemId: "minecraft:chest" }), invItem({ itemId: "potion" })])
    const byId = Object.fromEntries(objetosStacks(inv, boxes).map((s) => [s.itemId, s.deliverable]))
    expect(byId).toEqual({ "minecraft:chest": false, potion: true })
    expect(isDeliverable({ itemId: "Chest_big" })).toBe(false)
  })

  it("sorts the rarest first, then by name", () => {
    const inv = inventory([
      invItem({ itemId: "b", rarity: ArcadeInventoryItem.rarity.COMMON }),
      invItem({ itemId: "z", rarity: ArcadeInventoryItem.rarity.LEGENDARY }),
      invItem({ itemId: "a", rarity: ArcadeInventoryItem.rarity.COMMON }),
    ])
    expect(objetosStacks(inv, boxes).map((s) => s.itemId)).toEqual(["z", "a", "b"])
  })

  it("is empty rather than throwing on a missing inventory", () => {
    expect(objetosStacks(undefined, boxes)).toEqual([])
  })
})

describe("resolveBoxes", () => {
  const config = (items: LootboxItemConfig[]): LootboxConfigEntity => ({
    rarityRanges: {},
    lootboxConfig: { boxes: [{ ...boxConfig("battle_box"), items }] },
  })

  const item = (id: string, weight: number, rarity?: LootboxItemConfig.rarity): LootboxItemConfig =>
    ({ id, weight, type: "item", data: "", amount: 1, ...(rarity ? { rarity } : {}) }) as LootboxItemConfig

  it("turns weights into percentages over the box's own total", () => {
    const [box] = resolveBoxes(config([item("a", 25), item("b", 75)]))
    const pct = Object.fromEntries(box.odds.map((o) => [o.rarity, o.pct]))
    expect(pct.uncommon).toBe(25)
    expect(pct.common).toBe(75)
  })

  it("sums the odds to 100 across every tier", () => {
    const [box] = resolveBoxes(config([item("a", 1), item("b", 9), item("c", 15), item("d", 75)]))
    expect(box.odds.reduce((s, o) => s + o.pct, 0)).toBeCloseTo(100)
  })

  it("groups items sharing a tier into one slice, sorted by likelihood", () => {
    const [box] = resolveBoxes(config([item("a", 60), item("b", 20), item("c", 20)]))
    expect(box.odds).toEqual([
      { rarity: "common", pct: 60 },
      { rarity: "uncommon", pct: 40 },
    ])
  })

  it("does not divide by zero when every weight is zero", () => {
    const [box] = resolveBoxes(config([item("a", 0), item("b", 0)]))
    expect(box.odds.every((o) => o.pct === 0)).toBe(true)
  })

  it("prefers an explicit rarity over the weight band", () => {
    const [box] = resolveBoxes(config([item("a", 90, LootboxItemConfig.rarity.LEGENDARY)]))
    expect(box.items[0].rarity).toBe("legendary")
    expect(box.odds[0].rarity).toBe("legendary")
  })

  it("backfills rarity from the weight when the config omits it", () => {
    const [box] = resolveBoxes(config([item("a", 1)]))
    expect(box.items[0].rarity).toBe("legendary")
  })

  it("is empty rather than throwing on a missing config", () => {
    expect(resolveBoxes(undefined)).toEqual([])
  })
})

describe("boxAccent", () => {
  it("maps the config's theme names onto arcade neons", () => {
    expect(boxAccent("blue")).toBe("cyan")
    expect(boxAccent("green")).toBe("lime")
    expect(boxAccent("red")).toBe("magenta")
  })

  it("falls back to violet for an unknown or missing theme", () => {
    expect(boxAccent(undefined)).toBe("violet")
    expect(boxAccent("chartreuse")).toBe("violet")
  })
})

describe("pickBox", () => {
  const boxes = [{ id: "trainer_box" }, { id: "evolution_box" }]

  it("falls back to the first box with stock on a fresh visit", () => {
    expect(pickBox(boxes, null, { trainer_box: 0, evolution_box: 2 })?.id).toBe("evolution_box")
  })

  it("keeps the picked box even when it is empty now", () => {
    expect(pickBox(boxes, "trainer_box", { trainer_box: 0, evolution_box: 2 })?.id).toBe("trainer_box")
  })

  it("uses the first box when nothing is owned or the pick is unknown", () => {
    expect(pickBox(boxes, "gone", {})?.id).toBe("trainer_box")
  })
})
