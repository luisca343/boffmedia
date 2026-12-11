import { describe, expect, it } from "vitest"
import { biomePageId, isHere, parsePlace, samePlace, weatherWord } from "./worldContext"

describe("parsePlace", () => {
  it("keeps the fields the mod sends", () => {
    expect(parsePlace({ username: "x", biome: "terralith:shrubland", dayTime: 18000, timeSlots: ["night", "MIDNIGHT"], weather: "RAIN" })).toEqual({
      biome: "terralith:shrubland",
      dayTime: 18000,
      timeSlots: ["NIGHT", "MIDNIGHT"],
      weather: "RAIN",
    })
  })

  it("is null for an old mod that sends none of them", () => {
    expect(parsePlace({ username: "x", uuid: "u", world: "w", x: 1, y: 2, z: 3 })).toBeNull()
    expect(parsePlace(null)).toBeNull()
    expect(parsePlace("nope")).toBeNull()
  })

  it("drops a malformed field and keeps the good ones", () => {
    expect(parsePlace({ biome: "", dayTime: 99999, timeSlots: ["TEATIME", 3], weather: "SNOW" })).toBeNull()
    expect(parsePlace({ biome: "minecraft:plains", dayTime: "noon", weather: "CLEAR" })).toEqual({ biome: "minecraft:plains", weather: "CLEAR" })
  })
})

describe("samePlace", () => {
  it("compares by value", () => {
    expect(samePlace({ biome: "a:b", timeSlots: ["DAY"] }, { biome: "a:b", timeSlots: ["DAY"] })).toBe(true)
    expect(samePlace({ biome: "a:b" }, { biome: "a:c" })).toBe(false)
    expect(samePlace(null, null)).toBe(true)
    expect(samePlace(null, { weather: "RAIN" })).toBe(false)
  })
})

describe("weatherWord", () => {
  it("says rain and storm, and leaves clear weather out", () => {
    expect(weatherWord("RAIN")).toBe("rain")
    expect(weatherWord("STORM")).toBe("storm")
    expect(weatherWord("CLEAR")).toBeNull()
    expect(weatherWord(undefined)).toBeNull()
  })
})

describe("biomePageId / isHere", () => {
  const pages = new Set(["terralith:shrubland", "minecraft:plains", "terralith:cave/fungal_caves"])

  it("finds the page of a biome the list has, with the same resource location", () => {
    expect(biomePageId("terralith:shrubland", pages)).toBe("terralith:shrubland")
    expect(biomePageId("terralith:cave/fungal_caves", pages)).toBe("terralith:cave/fungal_caves")
  })

  it("is null when the biome has no page, the list is not loaded or there is no biome", () => {
    expect(biomePageId("othermod:swamp", pages)).toBeNull()
    expect(biomePageId("terralith:shrubland", null)).toBeNull()
    expect(biomePageId(undefined, pages)).toBeNull()
  })

  it("marks the player's biome and no other", () => {
    expect(isHere({ biome: "terralith:shrubland" }, "terralith:shrubland")).toBe(true)
    expect(isHere({ biome: "terralith:shrubland" }, "minecraft:plains")).toBe(false)
    expect(isHere(null, "minecraft:plains")).toBe(false)
    expect(isHere({ weather: "RAIN" }, "minecraft:plains")).toBe(false)
  })
})
