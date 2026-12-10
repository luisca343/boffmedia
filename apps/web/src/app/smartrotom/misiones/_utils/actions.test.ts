import { describe, expect, it } from "vitest"
import { FIXTURE_QUESTS } from "./fixtures"
import { availableActions, failureOf, outcomeOf } from "./actions"

const byId = (id: number) => FIXTURE_QUESTS.find((q) => q.id === id)!

describe("availableActions", () => {
  it("offers Aceptar for an available quest and nothing else", () => {
    expect(availableActions(byId(6))).toEqual({ accept: true, abandon: false, finish: false, deliverToGiver: false })
  })
  it("a NOT_STARTED quest is acceptable only when its requirements are met", () => {
    expect(availableActions(byId(9)).accept).toBe(true)
    expect(availableActions(byId(10)).accept).toBe(false)
  })
  it("a locked quest offers nothing", () => {
    expect(availableActions(byId(11))).toEqual({ accept: false, abandon: false, finish: false, deliverToGiver: false })
  })
  it("an available quest with unmet requirements cannot be accepted", () => {
    const held = { ...byId(6), requirements: { ...byId(6).requirements, available: false } }
    expect(availableActions(held).accept).toBe(false)
  })
  it("an active quest can be abandoned; objectives still open means no Terminar", () => {
    expect(availableActions(byId(2))).toEqual({ accept: false, abandon: true, finish: false, deliverToGiver: false })
  })
  it("a ready Npc quest offers Abandonar and the giver hand-in, never Terminar (B-92)", () => {
    expect(availableActions(byId(4))).toEqual({ accept: false, abandon: true, finish: false, deliverToGiver: true })
  })
  it("a ready Instant quest offers Terminar (B-93)", () => {
    expect(availableActions(byId(5))).toEqual({ accept: false, abandon: true, finish: true, deliverToGiver: false })
  })
  it("a quest with no objectives is never finishable", () => {
    expect(availableActions({ ...byId(5), objectives: [] }).finish).toBe(false)
  })
  it("a closed quest offers nothing", () => {
    for (const id of [13, 17]) expect(availableActions(byId(id))).toEqual({ accept: false, abandon: false, finish: false, deliverToGiver: false })
  })
})

describe("failureOf", () => {
  it("the relay's codes win over the status", () => {
    expect(failureOf(422, "MISIONES_PLAYER_OFFLINE")).toBe("offline")
    expect(failureOf(503, "MISIONES_PLAYER_OFFLINE")).toBe("offline")
    expect(failureOf(200, "MISIONES_ACTION_REFUSED")).toBe("refused")
    expect(failureOf(500, "MISIONES_FINISH_NOT_ALLOWED")).toBe("notAllowed")
    expect(failureOf(409, "MISIONES_QUEST_NOT_FOUND")).toBe("notFound")
    expect(failureOf(409, "MISIONES_ACTION_INVALID")).toBe("generic")
  })
  it("reads the rest from the status", () => {
    expect(failureOf(409, "ANY_CODE")).toBe("refused")
    expect(failureOf(409)).toBe("refused")
    expect(failureOf(422)).toBe("notAllowed")
    expect(failureOf(422, "SOMETHING_ELSE")).toBe("notAllowed")
    expect(failureOf(404)).toBe("notFound")
    expect(failureOf(503)).toBe("unavailable")
    expect(failureOf(401)).toBe("signedOut")
    expect(failureOf(403)).toBe("noPlayer")
  })
  it("anything else is generic", () => {
    expect(failureOf(400)).toBe("generic")
    expect(failureOf(500)).toBe("generic")
    expect(failureOf(0)).toBe("generic")
  })
})

describe("outcomeOf", () => {
  it("names the outcome from the returned status", () => {
    expect(outcomeOf("accept", "ACTIVE")).toBe("accepted")
    expect(outcomeOf("finish", "COMPLETED")).toBe("finished")
    expect(outcomeOf("abandon", "AVAILABLE")).toBe("abandoned")
    expect(outcomeOf("abandon", "NOT_STARTED")).toBe("abandoned")
  })
  it("a status that does not match the action is neutral", () => {
    expect(outcomeOf("finish", "ACTIVE")).toBe("neutral")
    expect(outcomeOf("accept", "COMPLETED")).toBe("neutral")
    expect(outcomeOf("abandon", "ACTIVE")).toBe("neutral")
    expect(outcomeOf("accept", undefined)).toBe("neutral")
    expect(outcomeOf("accept", "SOMETHING")).toBe("neutral")
  })
})
