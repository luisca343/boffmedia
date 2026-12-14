import { describe, expect, it } from "vitest"
import { blockCoords, coordsText, dimensionKey } from "./place"

describe("dimensionKey", () => {
  it("maps the three vanilla dimensions", () => {
    expect(dimensionKey("minecraft:overworld")).toBe("overworld")
    expect(dimensionKey("minecraft:the_nether")).toBe("nether")
    expect(dimensionKey("minecraft:the_end")).toBe("end")
  })

  it("treats anything else as unknown, never as a raw id", () => {
    expect(dimensionKey("twilightforest:twilight_forest")).toBe("unknown")
    expect(dimensionKey("")).toBe("unknown")
    expect(dimensionKey("overworld")).toBe("unknown")
  })
})

describe("coordsText", () => {
  it("writes x y z separated by spaces", () => {
    expect(coordsText({ x: 120, y: 64, z: 310 })).toBe("120 64 310")
  })

  it("keeps the sign of negative coordinates", () => {
    expect(coordsText({ x: -120, y: -8, z: -1 })).toBe("-120 -8 -1")
  })
})

describe("blockCoords", () => {
  it("floors, so a fraction below zero is the block before", () => {
    expect(blockCoords({ x: 10.9, y: 64.2, z: -0.5 })).toEqual({ x: 10, y: 64, z: -1 })
  })

  it("leaves whole numbers alone", () => {
    expect(blockCoords({ x: -3, y: 0, z: 7 })).toEqual({ x: -3, y: 0, z: 7 })
  })
})
