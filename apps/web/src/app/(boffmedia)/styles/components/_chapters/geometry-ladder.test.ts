import { describe, expect, it } from "vitest"
import { cutLadder } from "@boffmedia/tailwind-config/base"
import { GEOMETRY_CLASS, GEOMETRY_LADDER, GEOMETRY_ROLES, type GeometryFamily } from "./geometry-ladder"

const FAMILIES = Object.keys(cutLadder) as GeometryFamily[]

// The utility that sets the size, per family (base.ts: chamfer-N, corner-N, slant-N, seal-N).
const SIZE_PREFIX: Record<GeometryFamily, string> = { chamfer: "chamfer", corner: "corner", slant: "slant", seal: "seal" }
// The shape and stroke utilities each family pairs with.
const SHAPE: Record<GeometryFamily, string[]> = {
  chamfer: ["cut-tag", "cut-tag-edge"],
  corner: ["cut-corner", "cut-corner-edge"],
  slant: ["cut", "cut-edge-slant"],
  seal: ["cut-seal", "cut-seal-edge"],
}

describe("GEOMETRY_LADDER", () => {
  it("deep-equals the cutLadder of the tailwind config", () => {
    expect(GEOMETRY_LADDER).toEqual(cutLadder)
  })

  it.each(FAMILIES)("%s: one class string per rung, with its shape, stroke and size utility", (family) => {
    expect(Object.keys(GEOMETRY_CLASS[family])).toEqual([...cutLadder[family]])
    for (const rung of cutLadder[family]) {
      const tokens = GEOMETRY_CLASS[family][rung].split(" ")
      for (const utility of SHAPE[family]) expect(tokens).toContain(utility)
      expect(tokens).toContain(`${SIZE_PREFIX[family]}-${rung}`)
    }
  })

  it("names one role per family, plus the square strip", () => {
    const families = GEOMETRY_ROLES.map((r) => r.family)
    expect([...families].sort()).toEqual([...FAMILIES, "square"].sort())
  })
})
