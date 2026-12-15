import { describe, expect, it } from "vitest"
import {
  isBetterMark,
  readMarks,
  readRetos,
  readSquirdle,
  readVoltorb,
  storeKey,
  writeMark,
  writeReto,
  writeSquirdle,
  writeVoltorb,
  type VoltorbSave,
  type StoreLike,
} from "./retoStore"

const UUID = "11111111-2222-3333-4444-555555555555"
const DAY = "2026-12-10"

/** A Storage in a Map, with switches to make it fail the way a real browser does. */
function fakeStorage(opts: { getThrows?: boolean; setThrows?: boolean } = {}) {
  const data = new Map<string, string>()
  const storage: StoreLike & { data: Map<string, string> } = {
    data,
    getItem(key) {
      if (opts.getThrows) throw new Error("blocked")
      return data.get(key) ?? null
    },
    setItem(key, value) {
      if (opts.setThrows) throw new Error("quota")
      data.set(key, value)
    },
  }
  return storage
}

describe("keys", () => {
  it("are one per concern and per uuid", () => {
    expect(storeKey("retos", UUID)).toBe(`smartrotom.arcade.retos.${UUID}`)
    expect(storeKey("marks", UUID)).toBe(`smartrotom.arcade.marks.${UUID}`)
    expect(storeKey("squirdle", UUID)).toBe(`smartrotom.arcade.squirdle.${UUID}`)
    expect(storeKey("voltorb", UUID)).toBe(`smartrotom.arcade.voltorb.${UUID}`)
  })
})

describe("retos", () => {
  it("round-trips a reto", () => {
    const s = fakeStorage()
    expect(writeReto(s, UUID, DAY, "squirdle", "resuelto")).toBe(true)
    expect(readRetos(s, UUID, DAY).games).toEqual({ squirdle: "resuelto" })
    expect(JSON.parse(s.data.get(storeKey("retos", UUID))!).v).toBe(1)
  })

  it("keeps the other games when one is added", () => {
    const s = fakeStorage()
    writeReto(s, UUID, DAY, "squirdle", "resuelto")
    writeReto(s, UUID, DAY, "puzle", "resuelto")
    expect(readRetos(s, UUID, DAY).games).toEqual({ squirdle: "resuelto", puzle: "resuelto" })
  })

  it("replaces yesterday's retos when a new day starts", () => {
    const s = fakeStorage()
    writeReto(s, UUID, "2026-12-09", "squirdle", "resuelto")
    expect(readRetos(s, UUID, DAY).games).toEqual({})
    writeReto(s, UUID, DAY, "voltorb", "resuelto")
    const saved = JSON.parse(s.data.get(storeKey("retos", UUID))!)
    expect(saved.day).toBe(DAY)
    expect(saved.games).toEqual({ voltorb: "resuelto" })
  })

  it("never turns a solved reto into a failed one", () => {
    const s = fakeStorage()
    writeReto(s, UUID, DAY, "squirdle", "resuelto")
    expect(writeReto(s, UUID, DAY, "squirdle", "fallado")).toBe(false)
    expect(readRetos(s, UUID, DAY).games.squirdle).toBe("resuelto")
  })

  it("reads corrupt JSON as an empty board", () => {
    const s = fakeStorage()
    s.data.set(storeKey("retos", UUID), "{not json")
    expect(readRetos(s, UUID, DAY).games).toEqual({})
  })

  it("reads a wrong shape as an empty board", () => {
    const s = fakeStorage()
    for (const bad of [
      JSON.stringify({ v: 2, day: DAY, games: { squirdle: "resuelto" } }),
      JSON.stringify({ v: 1, day: DAY, games: [] }),
      JSON.stringify({ v: 1, day: DAY }),
      JSON.stringify("squirdle"),
      JSON.stringify(null),
    ]) {
      s.data.set(storeKey("retos", UUID), bad)
      expect(readRetos(s, UUID, DAY).games).toEqual({})
    }
  })

  it("drops a status it does not know", () => {
    const s = fakeStorage()
    s.data.set(storeKey("retos", UUID), JSON.stringify({ v: 1, day: DAY, games: { squirdle: "hecho", puzle: "resuelto" } }))
    expect(readRetos(s, UUID, DAY).games).toEqual({ puzle: "resuelto" })
  })
})

describe("failing storage", () => {
  it("does not throw when setItem fails (quota, blocked)", () => {
    const s = fakeStorage({ setThrows: true })
    expect(() => writeReto(s, UUID, DAY, "squirdle", "resuelto")).not.toThrow()
    expect(writeReto(s, UUID, DAY, "squirdle", "resuelto")).toBe(false)
    expect(() => writeMark(s, UUID, { game: "squirdle", attempts: 3 })).not.toThrow()
    expect(() => writeSquirdle(s, UUID, DAY, ["a"], null)).not.toThrow()
  })

  it("reads empty when getItem throws", () => {
    const s = fakeStorage({ getThrows: true })
    expect(readRetos(s, UUID, DAY).games).toEqual({})
    expect(readMarks(s, UUID)).toEqual({ v: 1 })
    expect(readSquirdle(s, UUID, DAY)).toBeNull()
    expect(() => writeReto(s, UUID, DAY, "squirdle", "resuelto")).not.toThrow()
  })

  it("reads empty and writes nothing without a storage at all", () => {
    expect(readRetos(null, UUID, DAY).games).toEqual({})
    expect(writeReto(null, UUID, DAY, "squirdle", "resuelto")).toBe(false)
    expect(writeSquirdle(undefined, UUID, DAY, [], null)).toBe(false)
  })
})

describe("no uuid (signed out)", () => {
  it("reads empty and never writes", () => {
    const s = fakeStorage()
    expect(readRetos(s, null, DAY).games).toEqual({})
    expect(readMarks(s, null)).toEqual({ v: 1 })
    expect(readSquirdle(s, null, DAY)).toBeNull()
    expect(writeReto(s, null, DAY, "squirdle", "resuelto")).toBe(false)
    expect(writeMark(s, null, { game: "squirdle", attempts: 2 })).toBe(false)
    expect(writeSquirdle(s, null, DAY, ["a"], null)).toBe(false)
    expect(s.data.size).toBe(0)
  })
})

describe("marks", () => {
  it("saves the first mark of a game", () => {
    const s = fakeStorage()
    expect(writeMark(s, UUID, { game: "squirdle", attempts: 5 })).toBe(true)
    expect(readMarks(s, UUID).squirdle).toEqual({ attempts: 5 })
  })

  it("squirdle: only fewer attempts is better", () => {
    const s = fakeStorage()
    writeMark(s, UUID, { game: "squirdle", attempts: 4 })
    expect(writeMark(s, UUID, { game: "squirdle", attempts: 4 })).toBe(false)
    expect(writeMark(s, UUID, { game: "squirdle", attempts: 6 })).toBe(false)
    expect(readMarks(s, UUID).squirdle).toEqual({ attempts: 4 })
    expect(writeMark(s, UUID, { game: "squirdle", attempts: 3 })).toBe(true)
    expect(readMarks(s, UUID).squirdle).toEqual({ attempts: 3 })
  })

  it("voltorb: a higher bank is better and keeps its level", () => {
    const s = fakeStorage()
    writeMark(s, UUID, { game: "voltorb", bank: 100, level: 3 })
    expect(writeMark(s, UUID, { game: "voltorb", bank: 90, level: 5 })).toBe(false)
    expect(writeMark(s, UUID, { game: "voltorb", bank: 412, level: 4 })).toBe(true)
    expect(readMarks(s, UUID).voltorb).toEqual({ bank: 412, level: 4 })
  })

  it("typedoku: a lower time is better", () => {
    const s = fakeStorage()
    writeMark(s, UUID, { game: "typedoku", ms: 252_000 })
    expect(writeMark(s, UUID, { game: "typedoku", ms: 300_000 })).toBe(false)
    expect(writeMark(s, UUID, { game: "typedoku", ms: 200_000 })).toBe(true)
    expect(readMarks(s, UUID).typedoku).toEqual({ ms: 200_000 })
  })

  it("puzle: fewer moves is better", () => {
    const s = fakeStorage()
    writeMark(s, UUID, { game: "puzle", moves: 86 })
    expect(writeMark(s, UUID, { game: "puzle", moves: 90 })).toBe(false)
    expect(writeMark(s, UUID, { game: "puzle", moves: 60 })).toBe(true)
    expect(readMarks(s, UUID).puzle).toEqual({ moves: 60 })
  })

  it("keeps one game's mark when another is written", () => {
    const s = fakeStorage()
    writeMark(s, UUID, { game: "squirdle", attempts: 4 })
    writeMark(s, UUID, { game: "puzle", moves: 80 })
    expect(readMarks(s, UUID)).toEqual({ v: 1, squirdle: { attempts: 4 }, puzle: { moves: 80 } })
  })

  it("isBetterMark treats a missing mark as beatable", () => {
    expect(isBetterMark({ v: 1 }, { game: "typedoku", ms: 999 })).toBe(true)
  })

  it("drops a mark with the wrong shape and keeps the rest", () => {
    const s = fakeStorage()
    s.data.set(
      storeKey("marks", UUID),
      JSON.stringify({ v: 1, squirdle: { attempts: 0 }, voltorb: { bank: "lots", level: 3 }, puzle: { moves: 40 } }),
    )
    expect(readMarks(s, UUID)).toEqual({ v: 1, puzle: { moves: 40 } })
  })

  it("reads corrupt JSON as no marks", () => {
    const s = fakeStorage()
    s.data.set(storeKey("marks", UUID), "}}")
    expect(readMarks(s, UUID)).toEqual({ v: 1 })
  })
})

describe("squirdle save", () => {
  it("round-trips today's attempts", () => {
    const s = fakeStorage()
    writeSquirdle(s, UUID, DAY, ["charizard_base", "pikachu_base"], null)
    expect(readSquirdle(s, UUID, DAY)).toEqual({ v: 1, day: DAY, guesses: ["charizard_base", "pikachu_base"], fin: null })
  })

  it("keeps the end state", () => {
    const s = fakeStorage()
    writeSquirdle(s, UUID, DAY, ["a_base", "b_base"], "won")
    expect(readSquirdle(s, UUID, DAY)?.fin).toBe("won")
  })

  it("does not return another day's attempts", () => {
    const s = fakeStorage()
    writeSquirdle(s, UUID, "2026-12-09", ["a_base"], null)
    expect(readSquirdle(s, UUID, DAY)).toBeNull()
  })

  it("rejects a wrong shape", () => {
    const s = fakeStorage()
    const key = storeKey("squirdle", UUID)
    for (const bad of [
      { v: 1, day: DAY, guesses: "a", fin: null },
      { v: 1, day: DAY, guesses: [1, 2], fin: null },
      { v: 1, day: DAY, guesses: ["a"], fin: "draw" },
      { v: 1, day: DAY, guesses: Array.from({ length: 8 }, () => "a"), fin: null },
      { v: 3, day: DAY, guesses: [], fin: null },
    ]) {
      s.data.set(key, JSON.stringify(bad))
      expect(readSquirdle(s, UUID, DAY)).toBeNull()
    }
    s.data.set(key, "not json")
    expect(readSquirdle(s, UUID, DAY)).toBeNull()
  })

  it("keeps two players on one browser apart", () => {
    const s = fakeStorage()
    writeSquirdle(s, UUID, DAY, ["a_base"], null)
    expect(readSquirdle(s, "other-uuid", DAY)).toBeNull()
  })
})

describe("voltorb run (OA5)", () => {
  const save = (patch: Partial<VoltorbSave["run"]> = {}): VoltorbSave => ({
    v: 1,
    run: { level: 3, banked: 96, round: 9, flips: 3, winStreak: 2, status: "playing", lostCoins: 0, deal: 4, ...patch },
    cells: Array.from({ length: 25 }, (_, i) => ({ v: i % 4, up: i === 1, mk: i === 2 ? [0, 3] : [] })),
  })

  it("round-trips the run, the board and the memo marks", () => {
    const s = fakeStorage()
    expect(writeVoltorb(s, UUID, save())).toBe(true)
    expect(readVoltorb(s, UUID)).toEqual(save())
    expect(JSON.parse(s.data.get(storeKey("voltorb", UUID))!).v).toBe(1)
  })

  it("keeps a lost or cleared board as it is until it is dismissed", () => {
    const s = fakeStorage()
    writeVoltorb(s, UUID, save({ status: "lost", round: 0, lostCoins: 6 }))
    expect(readVoltorb(s, UUID)?.run.status).toBe("lost")
  })

  it("reads corrupt JSON, a wrong shape and a bad board as nothing saved", () => {
    const s = fakeStorage()
    const key = storeKey("voltorb", UUID)
    s.data.set(key, "{not json")
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify({ ...save(), v: 2 }))
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify(save({ level: 9 })))
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify(save({ status: "won" as never })))
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify({ ...save(), cells: save().cells.slice(1) }))
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify({ ...save(), cells: save().cells.map((c) => ({ ...c, v: 7 })) }))
    expect(readVoltorb(s, UUID)).toBeNull()
    s.data.set(key, JSON.stringify({ ...save(), cells: save().cells.map((c) => ({ ...c, mk: [1, 1] })) }))
    expect(readVoltorb(s, UUID)).toBeNull()
  })

  it("never throws on blocked or full storage and does nothing signed out", () => {
    expect(readVoltorb(fakeStorage({ getThrows: true }), UUID)).toBeNull()
    expect(writeVoltorb(fakeStorage({ setThrows: true }), UUID, save())).toBe(false)
    const s = fakeStorage()
    expect(writeVoltorb(s, null, save())).toBe(false)
    expect(s.data.size).toBe(0)
    expect(readVoltorb(s, null)).toBeNull()
  })

  it("keeps one run per player on a shared browser", () => {
    const s = fakeStorage()
    writeVoltorb(s, UUID, save())
    expect(readVoltorb(s, "99999999-0000-0000-0000-000000000000")).toBeNull()
  })

  it("the voltorb mark is the highest bank, with its level", () => {
    const s = fakeStorage()
    expect(writeMark(s, UUID, { game: "voltorb", bank: 40, level: 3 })).toBe(true)
    expect(writeMark(s, UUID, { game: "voltorb", bank: 40, level: 5 })).toBe(false)
    expect(writeMark(s, UUID, { game: "voltorb", bank: 25, level: 6 })).toBe(false)
    expect(writeMark(s, UUID, { game: "voltorb", bank: 90, level: 2 })).toBe(true)
    expect(readMarks(s, UUID).voltorb).toEqual({ bank: 90, level: 2 })
  })
})
