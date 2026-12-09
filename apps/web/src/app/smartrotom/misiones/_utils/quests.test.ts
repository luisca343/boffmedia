import { describe, expect, it } from "vitest"
import { FIXTURE_DIALOGS, FIXTURE_QUESTS } from "./fixtures"
import {
  characterHref,
  characterKey,
  giverLocations,
  handNote,
  mapHref,
  missionHref,
  questHref,
  resolveCharacter,
  resolveQuest,
  searchQuests,
} from "./quests"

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

describe("characterKey / resolveCharacter / hrefs", () => {
  const locations = FIXTURE_DIALOGS.flatMap((d) => d.npcLocations)

  it("uses the entity uuid, else d<dialogId> (B-53)", () => {
    expect(characterKey(locations[0])).toBe("u-marta")
    expect(characterKey({ uuid: "", dialogId: 104 })).toBe("d104")
    expect(characterKey(104)).toBe("d104")
  })
  it("round-trips every located giver through its href", () => {
    for (const loc of locations) {
      const key = characterKey(loc)
      const param = characterHref(key).split("/").pop()
      const found = resolveCharacter(param, FIXTURE_DIALOGS)
      expect(found?.key).toBe(key)
      expect(found?.name).toBe(loc.name)
    }
  })
  it("two givers with one name stay two characters", () => {
    const a = resolveCharacter("u-marta", FIXTURE_DIALOGS)
    const b = resolveCharacter("u-marta-2", FIXTURE_DIALOGS)
    expect(a?.locations).toHaveLength(1)
    expect(b?.locations).toHaveLength(1)
    expect(a?.locations[0].uuid).not.toBe(b?.locations[0].uuid)
  })
  it("a giver never met resolves by d<dialogId> and never by name (B-53)", () => {
    const unmet = resolveCharacter("d104", FIXTURE_DIALOGS)
    expect(unmet).toMatchObject({ key: "d104", name: null, locations: [] })
    expect(resolveCharacter("Marta", FIXTURE_DIALOGS)).toBeNull()
    expect(resolveCharacter("d999", FIXTURE_DIALOGS)).toBeNull()
    // dialog 100 only has givers with a uuid: d100 would be a nameless double of Marta
    expect(resolveCharacter("d100", FIXTURE_DIALOGS)).toBeNull()
    expect(resolveCharacter("", FIXTURE_DIALOGS)).toBeNull()
    expect(resolveCharacter(null, FIXTURE_DIALOGS)).toBeNull()
  })
  it("builds the page paths", () => {
    expect(missionHref(7)).toBe("/smartrotom/misiones/mision/7")
    expect(characterHref("d104")).toBe("/smartrotom/misiones/personaje/d104")
  })
})

describe("mapHref", () => {
  it("round-trips a quest id and every giver key through the query", () => {
    for (const q of FIXTURE_QUESTS) {
      const params = new URL(mapHref(q.id), "http://x").searchParams
      expect(resolveQuest(FIXTURE_QUESTS, params.get("quest"))).toBe(q)
      expect(params.get("npc")).toBeNull()
    }
    const keys = [...FIXTURE_DIALOGS.flatMap((d) => d.npcLocations ?? []).map((loc) => characterKey(loc)), "d7", "a b/c?"]
    for (const key of keys) {
      const url = new URL(mapHref(key), "http://x")
      expect(url.pathname).toBe("/smartrotom/misiones/mapa")
      expect(url.searchParams.get("npc")).toBe(key)
    }
  })
})
