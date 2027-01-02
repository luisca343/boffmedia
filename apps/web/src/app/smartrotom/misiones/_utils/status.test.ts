import { describe, expect, it } from "vitest"
import { FIXTURE_QUESTS } from "./fixtures"
import { SEAL_INK, SEAL_LABEL_KEY, SEAL_WAX, completionCopy, sealOf } from "./status"
import type { SealState } from "../_types"

const byId = (id: number) => FIXTURE_QUESTS.find((q) => q.id === id)!

describe("sealOf", () => {
  it("covers every status", () => {
    expect(sealOf(byId(1))).toBe("active")
    expect(sealOf(byId(6))).toBe("available")
    expect(sealOf(byId(11))).toBe("locked")
    expect(sealOf(byId(13))).toBe("completed")
    expect(sealOf(byId(17))).toBe("failed")
  })
  it("NOT_STARTED follows requirements.available", () => {
    expect(sealOf(byId(9))).toBe("available")
    expect(sealOf(byId(10))).toBe("locked")
  })
  it("ready needs at least one objective and all of them met", () => {
    expect(sealOf(byId(4))).toBe("ready")
    expect(sealOf(byId(5))).toBe("active")
    expect(sealOf({ ...byId(4), completion: undefined })).toBe("active")
    expect(sealOf({ ...byId(4), objectives: [{ name: "Missing", progress: 0, total: 0 }] })).toBe("active")
    expect(sealOf(byId(1))).toBe("active")
    expect(sealOf(byId(3))).toBe("active")
  })
  it("a COMPLETED quest with met objectives stays completed", () => {
    expect(sealOf(byId(14))).toBe("completed")
  })
  it("every seal has a label key, wax and ink", () => {
    const states: SealState[] = ["available", "active", "ready", "locked", "completed", "failed"]
    for (const s of states) {
      expect(SEAL_LABEL_KEY[s]).toMatch(/^status\./)
      expect(SEAL_WAX[s]).toMatch(/^#/)
      expect(SEAL_INK[s]).toMatch(/^#/)
    }
    expect(SEAL_LABEL_KEY.ready).toBe("status.ready")
  })
})

describe("completionCopy", () => {
  it("follows the completion kind and is neutral when absent", () => {
    expect(completionCopy(byId(4), "Marta")).toEqual({ key: "completion.npc", values: { giver: "Marta" } })
    expect(completionCopy(byId(5), "Marta").key).toBe("completion.instant")
    expect(completionCopy(byId(1), null)).toEqual({ key: "completion.neutral", values: { giver: "" } })
  })
})
