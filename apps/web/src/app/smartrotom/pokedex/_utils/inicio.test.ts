import { describe, expect, it } from "vitest"
import {
  boardOrder,
  defaultSelection,
  filterCounts,
  filterSpawns,
  groupByRarity,
  isWide,
  keepSelection,
  levelLine,
  liveChange,
  milestone,
  newKeys,
  ordinalOf,
  parseSel,
  parseVer,
  readoutPick,
  resolveSel,
  selParam,
  verParam,
  voiceSentence,
  type VoiceState,
} from "./inicio"
import { MILESTONE_STEPS } from "./milestones"
import { spawnKey } from "./spawnRarity"
import type { PossibleSpawn } from "../_components/PossibleSpawns"

const UNSEEN = 0
const SEEN = 1
const CAUGHT = 2
const SHINY = 3

const spawn = (dex: number, percentage: number, form = "base"): PossibleSpawn =>
  ({ dex, species: `s${dex}`, form, palette: "none", rarity: 1, percentage, spriteUrl: "" }) as PossibleSpawn

/** 24 spawns: 16 caught or shiny, 5 seen, 3 unseen; dex 1 and 2 are followed. Chances climb with the dex. */
const READING = Array.from({ length: 24 }, (_, i) => spawn(i + 1, [0.0005, 0.05, 0.3, 1.2, 4][i % 5] + i / 1000))
const STATUS = new Map<number, number>()
READING.forEach((s, i) => STATUS.set(s.dex, i < 14 ? CAUGHT : i < 16 ? SHINY : i < 21 ? SEEN : UNSEEN))
const statusOf = (s: PossibleSpawn) => STATUS.get(s.dex) ?? null
const FOLLOWED = new Set([1, 2])
const isFollowed = (s: PossibleSpawn) => FOLLOWED.has(s.dex)
const keys = (list: PossibleSpawn[]) => list.map(spawnKey)

describe("groups and order", () => {
  it("B-26: groups run Extremadamente raro to Común and empty groups are dropped", () => {
    const groups = groupByRarity([spawn(1, 4), spawn(2, 0.0004), spawn(3, 0.4)])
    expect(groups.map((g) => g.tier)).toEqual(["legendary", "rare", "common"])
    expect(groupByRarity([])).toEqual([])
  })

  it("B-27: two readings with the same spawns in another order give the same tiles", () => {
    const a = [spawn(5, 1), spawn(3, 1), spawn(3, 1, "alolan"), spawn(9, 0.2)]
    const b = [...a].reverse()
    expect(keys(boardOrder(a))).toEqual(keys(boardOrder(b)))
    expect(keys(boardOrder(a))).toEqual(["9:base:none", "3:alolan:none", "3:base:none", "5:base:none"])
  })
})

describe("filters", () => {
  it("B-39: counts come from the whole reading, and a filter keeps only its matches", () => {
    const counts = filterCounts(READING, statusOf, isFollowed)
    expect(counts).toEqual({ all: 24, missing: 8, unseen: 3, following: 2 })
    expect(filterSpawns("following", READING, statusOf, isFollowed).map((s) => s.dex)).toEqual([1, 2])
    expect(filterSpawns("unseen", READING, statusOf, isFollowed)).toHaveLength(3)
  })

  it("without player data the player filters match nothing but following still works", () => {
    const none = () => null
    expect(filterCounts(READING, none, isFollowed)).toEqual({ all: 24, missing: 0, unseen: 0, following: 2 })
  })
})

describe("selection", () => {
  it("B-37: a followed Pokémon is the default; without one the rarest is", () => {
    const followedKey = spawnKey(READING[1])
    expect(defaultSelection(READING, isFollowed)).toBe(spawnKey(boardOrder(READING.filter(isFollowed))[0]))
    expect(followedKey).toBeTruthy()
    const none = () => false
    expect(defaultSelection(READING, none)).toBe(spawnKey(boardOrder(READING)[0]))
    expect(defaultSelection([], none)).toBeNull()
  })

  it("B-38: a refresh keeps the selection while it is shown, else the default applies", () => {
    const none = () => false
    const pick = spawnKey(READING[7])
    expect(keepSelection(pick, READING, none)).toBe(pick)
    const without = READING.filter((s) => s.dex !== READING[7].dex)
    expect(keepSelection(pick, without, none)).toBe(defaultSelection(without, none))
    expect(keepSelection(null, READING, none)).toBe(defaultSelection(READING, none))
  })

  it("B-43: the ordinal is the tile's index in board order and carries its scope", () => {
    const order = boardOrder(READING)
    for (const index of [0, 10, 23]) expect(ordinalOf(spawnKey(order[index]), READING)).toEqual({ n: index + 1, total: 24 })
    const missing = filterSpawns("missing", READING, statusOf, isFollowed)
    const inMissing = boardOrder(missing)
    expect(ordinalOf(spawnKey(inMissing[3]), missing)).toEqual({ n: 4, total: 8 })
    expect(ordinalOf("999:base:none", READING)).toBeNull()
  })
})

describe("readings", () => {
  it("B-48: the same key set is no change and brings nothing new", () => {
    const set = new Set(["1:base:none", "2:base:none"])
    expect(liveChange(new Set(set), set)).toBeNull()
    expect(newKeys(new Set(set), set).size).toBe(0)
  })

  it("counts what arrived and what left, and nothing for the first reading", () => {
    const prev = new Set(["1:base:none", "2:base:none"])
    const next = new Set(["2:base:none", "3:base:none", "4:base:none"])
    expect(liveChange(prev, next)).toEqual({ count: 3, added: 2, gone: 1 })
    expect([...newKeys(prev, next)].sort()).toEqual(["3:base:none", "4:base:none"])
    expect(liveChange(null, next)).toBeNull()
    expect(newKeys(null, next).size).toBe(0)
  })

  it("isWide is true for a top-tier spawn or a followed one", () => {
    expect(isWide([spawn(1, 0.0005)], new Set())).toBe(true)
    expect(isWide([spawn(1, 3)], new Set())).toBe(false)
    expect(isWide([spawn(25, 3, "base")], new Set(["25:base"]))).toBe(true)
    expect(isWide([spawn(25, 3, "")], new Set(["25:base"]))).toBe(true)
    expect(isWide([], new Set(["25:base"]))).toBe(false)
  })
})

describe("readoutPick", () => {
  it("A-25: names the board's first tile when nothing is followed", () => {
    expect(readoutPick(READING, new Set())).toBe(boardOrder(READING)[0])
  })

  it("A-25: names the first followed spawn in board order when one is followed", () => {
    const followed = new Set(["2:base", "7:base"])
    const pick = readoutPick(READING, followed)
    expect(pick).toBe(boardOrder(READING).find((s) => followed.has(`${s.dex}:${s.form}`)))
    expect(pick?.dex === 2 || pick?.dex === 7).toBe(true)
  })

  it("A-25: names nothing while the eyes are not wide", () => {
    expect(readoutPick([spawn(1, 3), spawn(2, 1.2)], new Set())).toBeNull()
    expect(readoutPick([], new Set())).toBeNull()
  })
})

describe("levelLine", () => {
  it("B-45: levels 49 and 61 read 49–61, with the most frequent method", () => {
    const line = levelLine([
      { minLevel: 49, maxLevel: 55, stringLocationTypes: ["Land"] },
      { minLevel: 52, maxLevel: 61, stringLocationTypes: ["Water"] },
      { minLevel: 50, maxLevel: 60, stringLocationTypes: ["Land"] },
    ])
    expect(line).toEqual({ min: 49, max: 61, method: "Land" })
  })

  it("is null with no usable rows", () => {
    expect(levelLine([])).toBeNull()
    expect(levelLine(null)).toBeNull()
    expect(levelLine([{ stringLocationTypes: ["Land"] }])).toBeNull()
  })
})

describe("milestone", () => {
  it("B-56: 412 of 1067 leaves 88 to 500; 520 goes to 750; 1066 goes to the total; 1067 is complete", () => {
    expect(milestone(412, 1067)).toEqual({ left: 88, goal: 500 })
    expect(milestone(520, 1067)).toEqual({ left: 230, goal: 750 })
    expect(milestone(1066, 1067)).toEqual({ left: 1, goal: 1067 })
    expect(milestone(1067, 1067)).toBe("complete")
    expect(milestone(0, 0)).toBeNull()
  })

  it("keeps the goal to the dexable total", () => {
    expect(milestone(90, 120)).toEqual({ left: 10, goal: 100 })
    expect(milestone(101, 120)).toEqual({ left: 19, goal: 120 })
    expect(MILESTONE_STEPS).toEqual([10, 50, 100, 250, 500, 750, 1000])
  })
})

describe("voiceSentence", () => {
  const base: VoiceState = {
    feed: "ready",
    lost: false,
    stale: false,
    sample: false,
    signedOut: false,
    dexError: false,
    count: 12,
    shown: 12,
    filter: "all",
    followedCount: 0,
    followed: null,
    rarest: { name: "Pikachu" },
  }

  it("B-58: a followed Pokémon is named, with no place words", () => {
    const parts = voiceSentence({ ...base, followed: { name: "Eevee" }, followedCount: 1 })
    expect(parts).toEqual([
      { key: "voice.reading", count: 12 },
      { key: "voice.following", ref: { name: "Eevee" } },
    ])
  })

  it("names the rarest when none is followed, and an unseen one by its number only", () => {
    expect(voiceSentence(base)[1]).toEqual({ key: "voice.rarest", ref: { name: "Pikachu" } })
    const unseen = voiceSentence({ ...base, rarest: { unseenNo: "0074" } })
    expect(unseen[1]).toEqual({ key: "voice.rarest", ref: { unseenNo: "0074" } })
    expect(JSON.stringify(unseen)).not.toContain("name")
  })

  it("B-116: a failed Pokédex request says dexError, never signedOut", () => {
    expect(voiceSentence({ ...base, dexError: true })).toEqual([{ key: "voice.dexError" }])
    expect(voiceSentence({ ...base, dexError: true, signedOut: false })[0].key).not.toBe("voice.signedOut")
    expect(voiceSentence({ ...base, signedOut: true })).toEqual([{ key: "voice.signedOut" }])
  })

  it("covers loading, lost, sample, nothing near and an empty filter", () => {
    expect(voiceSentence({ ...base, feed: "loading" })[0].key).toBe("voice.loading")
    expect(voiceSentence({ ...base, lost: true })[0].key).toBe("voice.lost")
    expect(voiceSentence({ ...base, stale: true })[0].key).toBe("voice.lost")
    expect(voiceSentence({ ...base, sample: true })[0].key).toBe("voice.sample")
    expect(voiceSentence({ ...base, count: 0, shown: 0 })[0].key).toBe("voice.none")
    expect(voiceSentence({ ...base, filter: "following", shown: 0, followedCount: 0 })[0].key).toBe("inicio.empty.followNoneTitle")
    expect(voiceSentence({ ...base, filter: "following", shown: 0, followedCount: 3 })[0].key).toBe("inicio.empty.followAwayTitle")
    expect(voiceSentence({ ...base, filter: "missing", shown: 0 })[0].key).toBe("inicio.empty.missingTitle")
    expect(voiceSentence({ ...base, filter: "unseen", shown: 0 })[0].key).toBe("inicio.empty.unseenTitle")
  })
})

describe("URL params", () => {
  it("B-117: ?ver= and ?sel= ignore unknown values", () => {
    expect(parseVer("sin-capturar")).toBe("missing")
    expect(parseVer("sin-ver")).toBe("unseen")
    expect(parseVer("siguiendo")).toBe("following")
    expect(parseVer("x")).toBeNull()
    expect(parseVer("constructor")).toBeNull()
    expect(parseVer(null)).toBeNull()
    expect(parseVer(null, "1")).toBe("following")
    expect(parseVer("x", "1")).toBeNull()
    expect(parseSel("6:base")).toBe("6:base")
    expect(parseSel("6:Alolan")).toBe("6:alolan")
    expect(parseSel("x")).toBeNull()
    expect(parseSel("6:ba se")).toBeNull()
    expect(parseSel(null)).toBeNull()
  })

  it("writes and resolves the params", () => {
    expect(verParam("all")).toBeNull()
    expect(verParam("missing")).toBe("sin-capturar")
    expect(selParam("6:base:none")).toBe("6:base")
    expect(resolveSel("6:base", [spawn(6, 1), spawn(7, 1)])).toBe("6:base:none")
    expect(resolveSel("9:base", [spawn(6, 1)])).toBeNull()
    expect(resolveSel(null, [spawn(6, 1)])).toBeNull()
  })
})
