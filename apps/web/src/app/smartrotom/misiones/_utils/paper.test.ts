import { describe, expect, it } from "vitest"
import { PAPER_CLASS, paperType } from "./paper"
import { FIXTURE_QUESTS } from "./fixtures"

const byId = (id: number) => FIXTURE_QUESTS.find((q) => q.id === id)!

describe("paperType (A2 order)", () => {
  it("seals lead to an envelope, whatever else the quest is", () => {
    expect(paperType(byId(11))).toBe("envelope")
    expect(paperType(byId(10))).toBe("envelope")
  })
  it("finished or failed one-offs are aged", () => {
    expect(paperType(byId(13))).toBe("aged")
    expect(paperType(byId(14))).toBe("aged")
    expect(paperType(byId(17))).toBe("aged")
    expect(paperType(byId(18))).toBe("aged")
  })
  it("repeatables are strips, even when completed", () => {
    expect(paperType(byId(15))).toBe("strip")
    expect(paperType(byId(16))).toBe("strip")
  })
  it("several objectives make a checklist", () => {
    expect(paperType(byId(3))).toBe("checklist")
    expect(paperType(byId(8))).toBe("checklist")
  })
  it("the rest is a letter", () => {
    expect(paperType(byId(1))).toBe("letter")
    expect(paperType(byId(2))).toBe("letter")
  })
  it("every type has a class string starting with ms-pp", () => {
    for (const cls of Object.values(PAPER_CLASS)) expect(cls.startsWith("ms-pp ")).toBe(true)
    expect(Object.keys(PAPER_CLASS)).toHaveLength(5)
  })
})
