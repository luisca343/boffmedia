import { describe, expect, it } from "vitest"
import { teamWeaknesses } from "./teamWeaknesses"

describe("teamWeaknesses", () => {
  it("lists types that hit two or more members, most-hit first", () => {
    const out = teamWeaknesses([["fire"], ["grass", "bug"], ["steel"], ["water"]])
    const byType = Object.fromEntries(out.map((w) => [w.type, w.count]))
    expect(byType.fire).toBe(2) // grass/bug and steel
    expect(byType.ground).toBe(2) // fire and steel
    expect(byType.rock).toBe(2) // fire and grass/bug
    expect(out.every((w) => w.count >= 2)).toBe(true)
    expect(out[0].count).toBeGreaterThanOrEqual(out[out.length - 1].count)
  })

  it("does not report a type that hits only one member", () => {
    expect(teamWeaknesses([["water"], ["normal"]]).map((w) => w.type)).not.toContain("grass")
  })

  it("ignores members without types and empty teams", () => {
    expect(teamWeaknesses([])).toEqual([])
    expect(teamWeaknesses([[], ["fire"]])).toEqual([])
  })

  it("counts a double-resisted type as not weak", () => {
    // ground hits electric+flying neutrally-immune: flying is immune, so no count
    const out = teamWeaknesses([["electric", "flying"], ["electric"]])
    expect(out.find((w) => w.type === "ground")).toBeUndefined()
  })
})
