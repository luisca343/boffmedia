import { describe, expect, it } from "vitest"
import { rarityOf } from "./rarity"

describe("rarityOf", () => {
  it.each([
    [0, "common"],
    [49, "common"],
    [50, "uncommon"],
    [199, "uncommon"],
    [200, "rare"],
    [499, "rare"],
    [500, "epic"],
    [999, "epic"],
    [1000, "legendary"],
    [50000, "legendary"],
  ])("%i is %s", (value, expected) => {
    expect(rarityOf(value)).toBe(expected)
  })
})
