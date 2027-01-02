import { describe, expect, it } from "vitest"
import type { PaperType, QuestData } from "../_types"
import { LEDGER_OBJECTIVES, PAPER_CLASS, paperType } from "./paper"
import { FIXTURE_QUESTS } from "./fixtures"

const byId = (id: number) => FIXTURE_QUESTS.find((q) => q.id === id)!
const objectives = (n: number, done = 0) => Array.from({ length: n }, (_, i) => ({ name: `Paso ${i + 1}`, progress: i < done ? 1 : 0, total: 1 }))
const make = (over: Partial<QuestData>): QuestData => ({ ...byId(2), ...over }) as QuestData

describe("paperType", () => {
  it("a sealed quest is an envelope, or a medal case when it waits on several quests", () => {
    expect(paperType(byId(11))).toBe("envelope")
    expect(paperType(byId(10))).toBe("envelope")
    const waiting = make({ status: "LOCKED" as QuestData["status"], requirements: { ...byId(11).requirements, requiredQuests: [1, 2] } })
    expect(paperType(waiting)).toBe("medal")
  })
  it("finished one-offs are aged and failed quests are their own paper", () => {
    for (const id of [13, 14]) expect(paperType(byId(id))).toBe("aged")
    for (const id of [17, 18]) expect(paperType(byId(id))).toBe("failed")
  })
  it("a quest with every objective met, still to hand in, is the pink note", () => {
    expect(paperType(byId(4))).toBe("ready")
    expect(paperType(byId(5))).not.toBe("ready")
  })
  it("repeatables are strips, even when completed", () => {
    expect(paperType(byId(15))).toBe("strip")
    expect(paperType(byId(16))).toBe("strip")
  })
  it("several objectives make a checklist, a lab notebook inside a chain, a ledger from five", () => {
    expect(paperType(byId(3))).toBe("checklist")
    expect(paperType(byId(8))).toBe("checklist")
    expect(paperType(make({ objectives: objectives(3), nextQuest: 8 }))).toBe("lab")
    expect(paperType(make({ objectives: objectives(LEDGER_OBJECTIVES) }))).toBe("ledger")
    expect(paperType(make({ objectives: objectives(LEDGER_OBJECTIVES - 1) }))).toBe("checklist")
  })
  it("a quest that closes on its last objective is a ring pad", () => {
    expect(paperType(make({ completion: "Instant", objectives: objectives(1) }))).toBe("pad")
    expect(paperType(make({ completion: "Npc", objectives: objectives(1) }))).toBe("letter")
  })
  it("the rest is a letter", () => {
    expect(paperType(byId(1))).toBe("letter")
    expect(paperType(byId(2))).toBe("letter")
  })
  it("the order is fixed: lock beats everything, then end states, then ready, repeatable, size", () => {
    const locked = make({ status: "LOCKED" as QuestData["status"], repeatable: true, objectives: objectives(6, 6) })
    expect(paperType(locked)).toBe("envelope")
    expect(paperType(make({ repeatable: true, completion: "Npc", objectives: objectives(2, 2) }))).toBe("ready")
    expect(paperType(make({ repeatable: true, objectives: objectives(6) }))).toBe("strip")
    expect(paperType(make({ completion: "Instant", objectives: objectives(3), nextQuest: 4 }))).toBe("lab")
  })
  it("every type but `unknown` is reachable from quest data; `unknown` never is", () => {
    const reached = new Set<PaperType>([
      ...FIXTURE_QUESTS.map(paperType),
      paperType(make({ status: "LOCKED" as QuestData["status"], requirements: { ...byId(11).requirements, requiredQuests: [1, 2] } })),
      paperType(make({ objectives: objectives(3), nextQuest: 8 })),
      paperType(make({ objectives: objectives(5) })),
      paperType(make({ completion: "Instant", objectives: objectives(1) })),
    ])
    const all = Object.keys(PAPER_CLASS) as PaperType[]
    expect([...all].filter((type) => type !== "unknown").every((type) => reached.has(type))).toBe(true)
    expect(reached.has("unknown")).toBe(false)
  })
  it("every type has a class string starting with ms-pp", () => {
    for (const cls of Object.values(PAPER_CLASS)) expect(cls.startsWith("ms-pp ")).toBe(true)
    expect(Object.keys(PAPER_CLASS)).toHaveLength(12)
  })
})
