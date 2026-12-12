import { describe, expect, it } from "vitest"
import type { PcPrefs } from "@boffmedia/shared"
import { decideFirstLoad, fromWire, toWire, type PrefsSnapshot } from "./prefsSync"

const empty: PrefsSnapshot = { boxMeta: {}, savedViews: [], tileMarks: true }
const row = (p: Partial<PcPrefs> = {}) => ({ boxMeta: [], savedViews: [], settings: {}, ...p }) as PcPrefs

describe("decideFirstLoad", () => {
  it("adopts the server row even when local data exists", () => {
    expect(decideFirstLoad(row(), { ...empty, boxMeta: { 1: { name: "A" } } })).toBe("adopt")
  })
  it("uploads local data once when the server has no row", () => {
    expect(decideFirstLoad(null, { ...empty, boxMeta: { 1: { name: "A" } } })).toBe("upload")
    expect(decideFirstLoad(null, { ...empty, tileMarks: false })).toBe("upload")
  })
  it("does nothing with no row and no local data", () => {
    expect(decideFirstLoad(null, empty)).toBe("none")
  })
})

describe("wire mapping", () => {
  it("round-trips box meta as a sorted array and back to a map", () => {
    const snap: PrefsSnapshot = {
      boxMeta: { 7: { theme: "forest" }, 2: { name: "Shinies" }, 3: {} },
      savedViews: [{ id: "sv-1", name: "Mis shinies", icon: "bookmark", tone: "info", filters: { isShiny: true } }],
      tileMarks: false,
    }
    const wire = toWire(snap)
    expect(wire.boxMeta.map((b) => b.box)).toEqual([2, 7])
    expect(wire.settings).toEqual({ tileMarks: false })
    const back = fromWire(wire as unknown as PcPrefs)
    expect(back.boxMeta[2]?.name).toBe("Shinies")
    expect(back.boxMeta[7]?.theme).toBe("forest")
    expect(back.savedViews[0]?.filters).toEqual({ isShiny: true })
    expect(back.tileMarks).toBe(false)
  })
  it("drops unknown themes and out-of-range boxes from the server", () => {
    const back = fromWire(row({ boxMeta: [{ box: 4, theme: "nope" }, { box: 99, name: "x" }] as PcPrefs["boxMeta"] }))
    expect(back.boxMeta[4]?.theme).toBeUndefined()
    expect(back.boxMeta[99]).toBeUndefined()
    expect(back.tileMarks).toBe(true)
  })
})

describe("lastVisit", () => {
  it("travels in settings and is omitted while unknown", () => {
    expect(toWire({ ...empty, lastVisit: 1700 }).settings).toEqual({ tileMarks: true, lastVisit: 1700 })
    expect(toWire({ ...empty, lastVisit: null }).settings).toEqual({ tileMarks: true })
  })
  it("reads back, null when the account has none", () => {
    expect(fromWire(row({ settings: { lastVisit: 1700 } })).lastVisit).toBe(1700)
    expect(fromWire(row()).lastVisit).toBeNull()
  })
})
