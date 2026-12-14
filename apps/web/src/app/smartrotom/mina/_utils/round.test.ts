import { describe, expect, it } from "vitest"
import {
  BAD,
  CELLS,
  COLS,
  METER_MAX,
  ROWS,
  WARN,
  aimCells,
  buildStrata,
  canSave,
  haulPayload,
  initialRound,
  pickItems,
  placeItems,
  resolveEnd,
  roundReducer,
  strike,
  type RoundItem,
  type RoundReward,
  type RoundState,
} from "./round"

function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rewards: RoundReward[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  value: 10 * (i + 1),
  width: (i % 3) + 1,
  height: (i % 2) + 1,
}))

const flat = (layers: number) => Array.from({ length: CELLS }, () => layers)
const item = (over: Partial<RoundItem> = {}): RoundItem => ({ id: 1, value: 10, x: 0, y: 0, w: 1, h: 1, found: false, order: 0, ...over })
const at = (x: number, y: number) => y * COLS + x

function playing(cells: number[], items: RoundItem[]): RoundState {
  let s = roundReducer(initialRound(), { type: "begin" })
  s = roundReducer(s, { type: "loaded", cells, items })
  return s
}

describe("constants", () => {
  it("matches the design", () => {
    expect([COLS, ROWS, METER_MAX, WARN, BAD]).toEqual([18, 10, 50, 33, 43])
  })
})

describe("buildStrata", () => {
  it("maps heightmap values to 1-6 layers", () => {
    const map = Array.from({ length: CELLS }, () => 0)
    ;[0.9, 0.6, 0.4, 0.2, 0.05, 0].forEach((v, i) => (map[i] = v))
    expect(buildStrata(map).slice(0, 6)).toEqual([6, 5, 4, 3, 2, 1])
    expect(buildStrata(map)).toHaveLength(CELLS)
  })
})

describe("pickItems + placeItems", () => {
  it("gives 3-5 distinct items for any seed", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const rng = seeded(seed)
      const picked = pickItems(rewards, rng)
      expect(picked.length).toBeGreaterThanOrEqual(3)
      expect(picked.length).toBeLessThanOrEqual(5)
      expect(new Set(picked.map((p) => p.id)).size).toBe(picked.length)
      expect(placeItems(picked, rng)).toHaveLength(picked.length)
    }
  })

  it("places without overlap and inside the wall", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const rng = seeded(seed)
      const items = placeItems(pickItems(rewards, rng), rng)
      for (const a of items) {
        expect(a.x).toBeGreaterThanOrEqual(0)
        expect(a.y).toBeGreaterThanOrEqual(0)
        expect(a.x + a.w).toBeLessThanOrEqual(COLS)
        expect(a.y + a.h).toBeLessThanOrEqual(ROWS)
        for (const b of items) {
          if (a === b) continue
          expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false)
        }
      }
    }
  })

  it("can reach the last row and column", () => {
    const wide: RoundReward = { id: 1, value: 1, width: 2, height: 2 }
    let reachedX = false
    let reachedY = false
    for (let seed = 1; seed <= 400; seed += 1) {
      const [it] = placeItems([wide], seeded(seed))
      if (it.x === COLS - 2) reachedX = true
      if (it.y === ROWS - 2) reachedY = true
    }
    expect(reachedX).toBe(true)
    expect(reachedY).toBe(true)
  })

  it("never comes back short even when random placement keeps colliding", () => {
    const big: RoundReward[] = [1, 2, 3, 4, 5].map((id) => ({ id, value: 1, width: 9, height: 5 }))
    const collide = () => 0 // every item wants (0, 0)
    const placed = placeItems(big.slice(0, 4), collide)
    expect(placed).toHaveLength(4)
  })

  it("draws by weight and removes what it drew", () => {
    const picked = pickItems(
      [
        { id: 1, value: 1, width: 1, height: 1 },
        { id: 2, value: 1_000_000, width: 1, height: 1 },
      ],
      () => 0.9,
      2,
    )
    expect(picked.map((p) => p.id)).toEqual([2, 1])
  })

  it("returns everything when the pool is smaller than the want", () => {
    expect(pickItems(rewards.slice(0, 2), seeded(1), 5)).toHaveLength(2)
  })
})

describe("aimCells", () => {
  it("pick: centre and four neighbours", () => {
    const aim = aimCells(at(5, 5), "pick")
    expect(aim).toHaveLength(5)
    expect(aim.filter((a) => a.level === 1).map((a) => a.index)).toEqual([at(5, 5)])
    expect(aim.some((a) => a.level === 3)).toBe(false)
  })
  it("hammer: the 3x3 block", () => {
    expect(aimCells(at(5, 5), "hammer")).toHaveLength(9)
  })
  it("clips at the corners", () => {
    expect(aimCells(at(0, 0), "pick")).toHaveLength(3)
    expect(aimCells(at(17, 9), "hammer")).toHaveLength(4)
  })
})

describe("strike", () => {
  const base = { cells: flat(6), items: [] as RoundItem[], meter: 0, nFound: 0 }

  it("pick removes 2 at the centre, 1 on the orthogonals, 0 on diagonals", () => {
    const r = strike(base, at(5, 5), "pick")
    expect(r.cells[at(5, 5)]).toBe(4)
    expect(r.cells[at(4, 5)]).toBe(5)
    expect(r.cells[at(6, 5)]).toBe(5)
    expect(r.cells[at(5, 4)]).toBe(5)
    expect(r.cells[at(5, 6)]).toBe(5)
    expect(r.cells[at(4, 4)]).toBe(6)
    expect(r.meter).toBe(1)
  })

  it("hammer removes 2 at the centre and orthogonals, 1 on diagonals", () => {
    const r = strike(base, at(5, 5), "hammer")
    expect(r.cells[at(5, 5)]).toBe(4)
    expect(r.cells[at(4, 5)]).toBe(4)
    expect(r.cells[at(4, 4)]).toBe(5)
    expect(r.meter).toBe(2)
  })

  it("never goes below zero and does not mutate its input", () => {
    const cells = flat(1)
    const r = strike({ ...base, cells }, at(5, 5), "hammer")
    expect(r.cells[at(5, 5)]).toBe(0)
    expect(cells[at(5, 5)]).toBe(1)
  })

  it("caps the meter", () => {
    expect(strike({ ...base, meter: 49 }, 0, "hammer").meter).toBe(METER_MAX)
    expect(strike({ ...base, meter: 50 }, 0, "pick").meter).toBe(METER_MAX)
  })

  it("finds an item when its last cell is cleared, and numbers the find", () => {
    const cells = flat(6)
    cells[at(3, 3)] = 2
    const r = strike({ cells, items: [item({ x: 3, y: 3 })], meter: 0, nFound: 0 }, at(3, 3), "pick")
    expect(r.found).toEqual([1])
    expect(r.items[0].found).toBe(true)
    expect(r.items[0].order).toBe(1)
    expect(r.nFound).toBe(1)
  })

  it("does not find an item with layers left", () => {
    const cells = flat(6)
    const r = strike({ cells, items: [item({ x: 3, y: 3 })], meter: 0, nFound: 0 }, at(3, 3), "pick")
    expect(r.found).toEqual([])
  })

  it("can find two items in one strike", () => {
    const cells = flat(6)
    cells[at(3, 3)] = 2
    cells[at(4, 3)] = 1
    const items = [item({ id: 1, x: 3, y: 3 }), item({ id: 2, x: 4, y: 3 })]
    const r = strike({ cells, items, meter: 0, nFound: 0 }, at(3, 3), "pick")
    expect(r.found).toEqual([1, 2])
    expect(r.items.map((i) => i.order)).toEqual([1, 2])
  })
})

describe("resolveEnd", () => {
  it("clear when everything is found", () => {
    expect(resolveEnd({ items: [item({ found: true })], meter: 3 })).toBe("clear")
  })
  it("collapse at the meter cap", () => {
    expect(resolveEnd({ items: [item()], meter: METER_MAX })).toBe("collapse")
  })
  it("clear beats collapse in the same strike", () => {
    expect(resolveEnd({ items: [item({ found: true })], meter: METER_MAX })).toBe("clear")
  })
  it("keeps going otherwise", () => {
    expect(resolveEnd({ items: [item()], meter: 10 })).toBeNull()
  })
})

describe("roundReducer", () => {
  const wall = () => {
    const cells = flat(1)
    return { cells, items: [item({ x: 0, y: 0 })] }
  }

  it("ignores strikes outside play", () => {
    const s = initialRound()
    expect(roundReducer(s, { type: "strike", idx: 0 })).toBe(s)
    const starting = roundReducer(s, { type: "begin" })
    expect(roundReducer(starting, { type: "strike", idx: 0 })).toBe(starting)
  })

  it("walks idle -> rotate-wait -> starting -> play", () => {
    let s = roundReducer(initialRound(), { type: "wait" })
    expect(s.phase).toBe("rotate-wait")
    s = roundReducer(s, { type: "begin" })
    expect(s.phase).toBe("starting")
    s = roundReducer(s, { type: "loaded", ...wall() })
    expect(s.phase).toBe("play")
  })

  it("only loads a wall from starting", () => {
    const s = initialRound()
    expect(roundReducer(s, { type: "loaded", ...wall() })).toBe(s)
  })

  it("an abort returns to idle with no wall", () => {
    const s = roundReducer(initialRound(), { type: "begin" })
    const a = roundReducer(s, { type: "abort" })
    expect(a.phase).toBe("idle")
    expect(a.cells).toEqual([])
  })

  it("switches tools only while playing", () => {
    expect(roundReducer(initialRound(), { type: "tool", tool: "hammer" }).tool).toBe("pick")
    const s = playing(flat(6), [item({ x: 9, y: 9 })])
    expect(roundReducer(s, { type: "tool", tool: "hammer" }).tool).toBe("hammer")
  })

  it("a strike that finds the last item ends the round as clear, with the toast ids", () => {
    const s = playing(flat(1), [item({ x: 4, y: 4 })])
    const e = roundReducer(s, { type: "strike", idx: at(4, 4) })
    expect(e.phase).toBe("end")
    expect(e.end).toBe("clear")
    expect(e.lastFound).toEqual([1])
    expect(e.hits).toEqual([])
    expect(e.save).toBe("idle")
  })

  it("collapses at 50 strikes of the pick and keeps what was found", () => {
    let s = playing(flat(6), [item({ x: 17, y: 9 })])
    for (let i = 0; i < 49; i += 1) s = roundReducer(s, { type: "strike", idx: at(2, 2) })
    expect(s.phase).toBe("play")
    s = roundReducer(s, { type: "strike", idx: at(2, 2) })
    expect(s.phase).toBe("end")
    expect(s.end).toBe("collapse")
    expect(s.meter).toBe(METER_MAX)
  })

  it("quits only from play, and nothing found means nothing to save", () => {
    const s = playing(flat(6), [item({ x: 9, y: 9 })])
    const q = roundReducer(s, { type: "quit" })
    expect(q.end).toBe("quit")
    expect(q.save).toBe("saved")
    expect(canSave(q)).toBe(false)
    expect(roundReducer(q, { type: "quit" })).toBe(q)
  })

  it("ignores strikes after the end", () => {
    const e = roundReducer(playing(flat(1), [item({ x: 4, y: 4 })]), { type: "strike", idx: at(4, 4) })
    expect(roundReducer(e, { type: "strike", idx: 0 })).toBe(e)
  })

  it("saves once: saving, then saved; a second saving is a no-op", () => {
    const e = roundReducer(playing(flat(1), [item({ x: 4, y: 4 })]), { type: "strike", idx: at(4, 4) })
    expect(canSave(e)).toBe(true)
    const saving = roundReducer(e, { type: "saving" })
    expect(saving.save).toBe("saving")
    expect(canSave(saving)).toBe(false)
    expect(roundReducer(saving, { type: "saving" })).toBe(saving)
    expect(roundReducer(saving, { type: "saved" }).save).toBe("saved")
  })

  it("keeps the haul on a save error and allows a retry", () => {
    const e = roundReducer(playing(flat(1), [item({ x: 4, y: 4 })]), { type: "strike", idx: at(4, 4) })
    const failed = roundReducer(roundReducer(e, { type: "saving" }), { type: "saveError" })
    expect(failed.save).toBe("save-error")
    expect(haulPayload(failed)).toHaveLength(1)
    expect(canSave(failed)).toBe(true)
    expect(roundReducer(failed, { type: "saving" }).save).toBe("saving")
  })

  it("saved and saveError only answer an in-flight save", () => {
    const e = roundReducer(playing(flat(1), [item({ x: 4, y: 4 })]), { type: "strike", idx: at(4, 4) })
    expect(roundReducer(e, { type: "saved" })).toBe(e)
    expect(roundReducer(e, { type: "saveError" })).toBe(e)
  })

  it("reset clears everything", () => {
    const e = roundReducer(playing(flat(1), [item({ x: 4, y: 4 })]), { type: "strike", idx: at(4, 4) })
    expect(roundReducer(e, { type: "reset" })).toEqual(initialRound())
  })
})

describe("haulPayload", () => {
  it("sends each found reward once with the table value", () => {
    const items = [item({ id: 3, value: 30, found: true, order: 1 }), item({ id: 3, value: 30, found: true, order: 2 }), item({ id: 4, value: 40 })]
    expect(haulPayload({ items })).toEqual([{ id: 3, value: 30 }])
  })
  it("is empty when nothing was found", () => {
    expect(haulPayload({ items: [item()] })).toEqual([])
  })
})
