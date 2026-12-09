import { describe, expect, it } from "vitest"
import { QuestStatus } from "@/types/misiones"
import type { QuestData } from "../_types"
import { paperType } from "./paper"
import { STATIONERY, stationeryFor } from "./stationery"

const quest = (dialogId: number, over: Partial<QuestData> = {}) =>
  ({
    id: 1,
    name: "Q",
    status: QuestStatus.ACTIVE,
    repeatable: false,
    objectives: [],
    requirements: { available: true },
    dialogId,
    ...over,
  }) as unknown as QuestData

/** Contrast of two opaque hex colours (WCAG). */
function ratio(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe("stationeryFor", () => {
  it("finds the Guardian and the Acreedor by the dialog their quest points at", () => {
    expect(stationeryFor(quest(4))?.letterhead).toBe("guardian")
    expect(stationeryFor(quest(13))?.letterhead).toBe("guardian")
    expect(stationeryFor(quest(8))?.letterhead).toBe("acreedor")
  })

  it("gives no row to an unknown giver, to the shared dialogs or to a quest with no dialog", () => {
    expect(stationeryFor(quest(100))).toBeNull()
    expect(stationeryFor(quest(6))).toBeNull()
    expect(stationeryFor(quest(-1))).toBeNull()
    expect(stationeryFor({ dialogId: undefined as unknown as number })).toBeNull()
    expect(stationeryFor(quest(Number.NaN))).toBeNull()
  })

  it("never changes the paper type (B-81)", () => {
    const bare = quest(100, { objectives: [{ name: "a", progress: 0, total: 1 }, { name: "b", progress: 0, total: 1 }] })
    const written = { ...bare, dialogId: 4 }
    expect(paperType(written)).toBe(paperType(bare))
    expect(paperType({ ...written, repeatable: true })).toBe("strip")
    expect(paperType({ ...written, status: QuestStatus.LOCKED, requirements: { available: false } as QuestData["requirements"] })).toBe("envelope")
  })

  it("holds RF-14 on every row: ink 4.5:1 and seal 3:1 against the tint", () => {
    for (const row of Object.values(STATIONERY)) {
      expect(ratio(row.ink, row.tint)).toBeGreaterThanOrEqual(4.5)
      expect(ratio(row.seal, row.tint)).toBeGreaterThanOrEqual(3)
    }
  })
})
