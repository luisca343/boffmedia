import { describe, expect, it } from "vitest"
import { distanceAndBearing, nearestLocation, sameDimension, worldKey } from "./geo"

const at = (x: number, z: number, world = "minecraft:overworld") => ({ x, z, world })

describe("sameDimension (D28)", () => {
  it("compares when the player's dimension is known", () => {
    expect(sameDimension("minecraft:the_nether", "minecraft:the_nether")).toBe(true)
    expect(sameDimension("minecraft:the_nether", "minecraft:overworld")).toBe(false)
  })
  it("assumes the overworld when the jar sends none", () => {
    expect(sameDimension(undefined, "minecraft:overworld")).toBe(true)
    expect(sameDimension(undefined, "minecraft:the_nether")).toBe(false)
  })
})

describe("distanceAndBearing", () => {
  const p = { x: 0, z: 0 }
  it("north is -Z, east is +X", () => {
    expect(distanceAndBearing(p, at(0, -100))).toEqual({ blocks: 100, dir: "N" })
    expect(distanceAndBearing(p, at(100, 0))).toEqual({ blocks: 100, dir: "E" })
    expect(distanceAndBearing(p, at(0, 100))?.dir).toBe("S")
    expect(distanceAndBearing(p, at(-100, 0))?.dir).toBe("O")
    expect(distanceAndBearing(p, at(100, -100))?.dir).toBe("NE")
    expect(distanceAndBearing(p, at(100, 100))?.dir).toBe("SE")
    expect(distanceAndBearing(p, at(-100, 100))?.dir).toBe("SO")
    expect(distanceAndBearing(p, at(-100, -100))?.dir).toBe("NO")
  })
  it("rounds the distance", () => {
    expect(distanceAndBearing(p, at(3, 4))?.blocks).toBe(5)
    expect(distanceAndBearing(p, at(1, 1))?.blocks).toBe(1)
  })
  it("is null across dimensions (B-19, B-44, B-45)", () => {
    expect(distanceAndBearing(p, at(10, 10, "minecraft:the_nether"))).toBeNull()
    expect(distanceAndBearing({ ...p, dimension: "minecraft:the_nether" }, at(10, 10))).toBeNull()
    expect(distanceAndBearing({ ...p, dimension: "minecraft:the_nether" }, at(10, 10, "minecraft:the_nether"))).not.toBeNull()
  })
})

describe("nearestLocation", () => {
  it("picks the closest in the player's dimension, null when none", () => {
    const far = at(500, 0)
    const near = at(10, 0)
    expect(nearestLocation({ x: 0, z: 0 }, [far, near])).toBe(near)
    expect(nearestLocation({ x: 0, z: 0 }, [at(1, 1, "minecraft:the_nether")])).toBeNull()
    expect(nearestLocation({ x: 0, z: 0 }, [])).toBeNull()
  })
})

describe("worldKey", () => {
  it("names the three vanilla dimensions", () => {
    expect(worldKey("minecraft:overworld")).toBe("overworld")
    expect(worldKey("minecraft:the_nether")).toBe("nether")
    expect(worldKey("minecraft:the_end")).toBe("end")
    expect(worldKey("mod:other")).toBeNull()
  })
})
