import { describe, expect, it } from "vitest"
import { FIXTURE_DIALOGS, FIXTURE_QUESTS } from "./fixtures"
import { giverLocations, handNote, questHref, resolveQuest, searchQuests } from "./quests"

describe("questHref / resolveQuest", () => {
  it("round-trips every quest through its href", () => {
    for (const q of FIXTURE_QUESTS) {
      const param = new URL(questHref(q.id), "http://x").searchParams.get("quest")
      expect(resolveQuest(FIXTURE_QUESTS, param)).toBe(q)
    }
  })
  it("999999 and 'abc' resolve to null (B-33, B-34)", () => {
    expect(resolveQuest(FIXTURE_QUESTS, "999999")).toBeNull()
    expect(resolveQuest(FIXTURE_QUESTS, "abc")).toBeNull()
    expect(resolveQuest(FIXTURE_QUESTS, "1.5")).toBeNull()
    expect(resolveQuest(FIXTURE_QUESTS, "")).toBeNull()
    expect(resolveQuest(FIXTURE_QUESTS, null)).toBeNull()
  })
})

describe("giverLocations / handNote", () => {
  it("reads the dialog the quest points at", () => {
    expect(giverLocations(FIXTURE_DIALOGS, { dialogId: 100 })).toHaveLength(2)
    expect(giverLocations(FIXTURE_DIALOGS, { dialogId: 104 })).toEqual([])
    expect(giverLocations(FIXTURE_DIALOGS, { dialogId: 555 })).toEqual([])
  })
  it("hand note: own dialog, else the dialog naming the quest, else null", () => {
    expect(handNote(FIXTURE_DIALOGS, { id: 1, dialogId: 100 })).toBe("Ven a verme cuando termines.")
    expect(handNote(FIXTURE_DIALOGS, { id: 3, dialogId: 555 })).toBe("Necesito ayuda.")
    expect(handNote(FIXTURE_DIALOGS, { id: 20, dialogId: 104 })).toBeNull()
  })
})

describe("searchQuests", () => {
  const quests = [
    { ...FIXTURE_QUESTS[0], id: 1, name: "Capturar un Pokémon", logText: "", category: "" },
    { ...FIXTURE_QUESTS[0], id: 2, name: "Otra", logText: "Habla con Marta", category: "" },
  ]
  const npcs = [{ name: "Marta", skin: "", dialogId: 100 }]
  it("ignores case and accents", () => {
    expect(searchQuests(quests, "POKEMON", []).map((q) => q.id)).toEqual([1])
    expect(searchQuests(quests, "pokémon", []).map((q) => q.id)).toEqual([1])
  })
  it("matches the log text and the giver name; empty term keeps all", () => {
    expect(searchQuests(quests, "habla", []).map((q) => q.id)).toEqual([2])
    expect(searchQuests(quests, "marta", npcs)).toHaveLength(2)
    expect(searchQuests(quests, "  ", [])).toBe(quests)
  })
})
