import { describe, expect, it } from "vitest"
import { FIXTURE_DIALOGS, FIXTURE_QUESTS } from "./fixtures"
import { missingFor } from "./missing"

const byId = (id: number) => FIXTURE_QUESTS.find((q) => q.id === id)!

describe("missingFor", () => {
  it("lists quest, dialog and level for a sealed quest (B-13)", () => {
    expect(missingFor(byId(11), FIXTURE_QUESTS, FIXTURE_DIALOGS)).toEqual([
      { kind: "quest", id: 12, name: "Eslabón previo" },
      { kind: "dialog", dialogId: 103, npcName: "Ines" },
      { kind: "level", level: 5 },
    ])
  })
  it("drops a required quest that is already completed (B-14)", () => {
    const quests = FIXTURE_QUESTS.map((q) => (q.id === 12 ? { ...q, status: "COMPLETED" as never } : q))
    expect(missingFor(byId(11), quests, FIXTURE_DIALOGS).some((m) => m.kind === "quest")).toBe(false)
  })
  it("an unknown dialog has no npc name; time, faction and scoreboard pass through raw (B-15)", () => {
    const sealed = {
      ...byId(10),
      requirements: {
        ...byId(10).requirements,
        requiredDialogs: [999],
        requiredLevel: 0,
        requiredTime: 3600,
        factionRequirements: ["rojos"] as never[],
        scoreboardRequirements: [{ objective: "kills", min: 3 }] as never[],
      },
    }
    expect(missingFor(sealed, FIXTURE_QUESTS, FIXTURE_DIALOGS)).toEqual([
      { kind: "dialog", dialogId: 999, npcName: null },
      { kind: "time", raw: "3600" },
      { kind: "faction", raw: "rojos" },
      { kind: "scoreboard", raw: JSON.stringify({ objective: "kills", min: 3 }) },
    ])
  })
  it("is empty for a quest that is not sealed", () => {
    expect(missingFor(byId(1), FIXTURE_QUESTS, FIXTURE_DIALOGS)).toEqual([])
  })
})
