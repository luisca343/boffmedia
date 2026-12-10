import { describe, expect, it } from "vitest"
import { byRarity, classifyRarity, formatPct } from "./spawnRarity"
import type { PossibleSpawn } from "../_components/PossibleSpawns"

const spawn = (dex: number, percentage: number, form = ""): PossibleSpawn => ({ dex, percentage, form }) as PossibleSpawn

describe("formatPct", () => {
  it("formats in Spanish with a decimal comma", () => {
    expect(formatPct(0.05, "es")).toBe("0,05")
    expect(formatPct(0.0004, "es")).toBe("<0,001")
    expect(formatPct(0.007, "es")).toBe("0,007")
    expect(formatPct(23.8, "es")).toBe("23,8")
  })

  it("formats in English with a decimal point", () => {
    expect(formatPct(0.05, "en")).toBe("0.05")
    expect(formatPct(23.8, "en")).toBe("23.8")
    expect(formatPct(0.0004, "en")).toBe("<0.001")
  })

  it("prints a dash for a value that is not a number", () => {
    expect(formatPct(Number.NaN, "es")).toBe("—")
    expect(formatPct(Number.POSITIVE_INFINITY, "en")).toBe("—")
  })

  it("keeps three decimals at the 0.001 edge", () => {
    expect(formatPct(0.001, "es")).toBe("0,001")
  })
})

describe("classifyRarity", () => {
  it("keeps the absolute thresholds", () => {
    expect(classifyRarity(0.001)).toBe("legendary")
    expect(classifyRarity(0.0011)).toBe("ultra")
    expect(classifyRarity(0.1)).toBe("ultra")
    expect(classifyRarity(0.11)).toBe("rare")
    expect(classifyRarity(0.5)).toBe("rare")
    expect(classifyRarity(0.51)).toBe("uncommon")
    expect(classifyRarity(2)).toBe("uncommon")
    expect(classifyRarity(2.01)).toBe("common")
  })
})

describe("byRarity", () => {
  it("orders by chance, then dex, then form, so a refresh never reshuffles equal chances", () => {
    const list = [spawn(25, 1), spawn(4, 1, "alolan"), spawn(4, 1), spawn(1, 5), spawn(9, 0.2)]
    const sorted = [...list].sort(byRarity).map((s) => `${s.dex}:${s.form}`)
    expect(sorted).toEqual(["9:", "4:", "4:alolan", "25:", "1:"])
    expect([...list].reverse().sort(byRarity).map((s) => `${s.dex}:${s.form}`)).toEqual(sorted)
  })
})
