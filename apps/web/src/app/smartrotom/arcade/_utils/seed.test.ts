import { describe, expect, it } from "vitest"
import { hashSeed, mulberry32, pickDaily } from "./seed"

describe("hashSeed", () => {
  it("is FNV-1a 32 bit (known vectors)", () => {
    expect(hashSeed("")).toBe(0x811c9dc5)
    expect(hashSeed("a")).toBe(0xe40c292c)
    expect(hashSeed("foobar")).toBe(0xbf9cf968)
  })
})

describe("mulberry32", () => {
  it("gives the same sequence for the same seed", () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })

  it("stays in [0, 1) and differs between seeds", () => {
    const a = mulberry32(1)
    const b = mulberry32(2)
    for (let i = 0; i < 200; i++) {
      const v = a()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
    expect(mulberry32(1)()).not.toBe(b())
  })
})

describe("pickDaily", () => {
  it("is deterministic for the same day and salt", () => {
    expect(pickDaily("2026-12-10", "squirdle", 1000)).toBe(pickDaily("2026-12-10", "squirdle", 1000))
  })

  it("stays inside [0, n)", () => {
    for (let d = 1; d <= 28; d++) {
      const v = pickDaily(`2026-12-${String(d).padStart(2, "0")}`, "squirdle", 37)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(37)
      expect(Number.isInteger(v)).toBe(true)
    }
  })

  it("gives different salts different picks", () => {
    const salts = ["squirdle", "typedoku", "puzle", "voltorb"]
    const picks = new Set(salts.map((s) => pickDaily("2026-12-10", s, 1_000_000)))
    expect(picks.size).toBeGreaterThan(1)
  })

  it("moves from one day to the next", () => {
    const picks = new Set(
      Array.from({ length: 10 }, (_, i) => pickDaily(`2026-12-${String(i + 1).padStart(2, "0")}`, "squirdle", 1000)),
    )
    expect(picks.size).toBeGreaterThan(5)
  })

  it("returns 0 for an empty list", () => {
    expect(pickDaily("2026-12-10", "squirdle", 0)).toBe(0)
  })
})
