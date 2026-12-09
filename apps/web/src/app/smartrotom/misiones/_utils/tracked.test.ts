import { describe, expect, it } from "vitest"
import { MAX_TRACKED, TRACKED_KEY, keepKnown, parseTracked, pin, readTracked, replace, unpin, writeTracked, type TrackedStorage } from "./tracked"

function memory(initial?: string): TrackedStorage & { value: string | null; writes: number } {
  const store = {
    value: initial ?? null,
    writes: 0,
    getItem: (key: string) => (key === TRACKED_KEY ? store.value : null),
    setItem: (key: string, value: string) => {
      if (key === TRACKED_KEY) {
        store.value = value
        store.writes += 1
      }
    },
  }
  return store
}

describe("readTracked", () => {
  it("B-79: a legacy single id is tracked and the key now holds a one-item array", () => {
    const storage = memory("7")
    expect(readTracked(storage)).toEqual([7])
    expect(storage.value).toBe("[7]")
  })

  it("reads an array as it was saved, in order", () => {
    expect(readTracked(memory("[3,1,2]"))).toEqual([3, 1, 2])
  })

  it("garbage gives an empty list and writes nothing", () => {
    for (const raw of ["not json", "{", "null", '"abc"', "true", '{"a":1}', "", "[]"]) {
      const storage = memory(raw)
      expect(readTracked(storage), raw).toEqual([])
      expect(storage.writes, raw).toBe(0)
    }
  })

  it("a bare number that is not a whole positive id reads as empty", () => {
    expect(readTracked(memory("-4"))).toEqual([])
    expect(readTracked(memory("1.5"))).toEqual([])
  })

  it("drops entries that are not whole positive ids, and repeats", () => {
    expect(readTracked(memory('[2,"x",null,2,-1,0,1.5,5]'))).toEqual([2, 5])
  })

  it("keeps at most three", () => {
    expect(readTracked(memory("[1,2,3,4,5]"))).toEqual([1, 2, 3])
    expect(MAX_TRACKED).toBe(3)
  })

  it("drops ids the data does not have when it knows them, keeping order", () => {
    expect(readTracked(memory("[9,2,8,1]"), [1, 2, 3])).toEqual([2, 1])
  })

  it("leaves ids alone while the data is not read yet", () => {
    expect(readTracked(memory("[9,2]"))).toEqual([9, 2])
  })

  it("a legacy id the data lacks is rewritten as an empty list", () => {
    const storage = memory("99")
    expect(readTracked(storage, [1, 2])).toEqual([])
    expect(storage.value).toBe("[]")
  })

  it("no storage, or a storage that throws, is an empty list", () => {
    expect(readTracked(null)).toEqual([])
    const broken: TrackedStorage = {
      getItem: () => {
        throw new Error("denied")
      },
      setItem: () => {
        throw new Error("denied")
      },
    }
    expect(readTracked(broken)).toEqual([])
    expect(() => writeTracked(broken, [1])).not.toThrow()
  })
})

describe("writeTracked", () => {
  it("saves a JSON array capped at three", () => {
    const storage = memory()
    writeTracked(storage, [4, 5, 6, 7])
    expect(storage.value).toBe("[4,5,6]")
  })
})

describe("parseTracked", () => {
  it("tells a legacy number from an array", () => {
    expect(parseTracked("5")).toEqual({ ids: [5], legacy: true })
    expect(parseTracked("[5]")).toEqual({ ids: [5], legacy: false })
    expect(parseTracked(null)).toEqual({ ids: [], legacy: false })
  })
})

describe("pin, unpin, replace", () => {
  it("pins up to three and never changes its input", () => {
    const base = [1, 2]
    expect(pin(base, 3)).toEqual({ kind: "pinned", ids: [1, 2, 3] })
    expect(base).toEqual([1, 2])
  })

  it("a fourth is not pinned: it asks", () => {
    expect(pin([1, 2, 3], 4)).toEqual({ kind: "full", ids: [1, 2, 3] })
  })

  it("pinning what is already pinned changes nothing, even when full", () => {
    expect(pin([1, 2, 3], 2)).toEqual({ kind: "same", ids: [1, 2, 3] })
  })

  it("unpins one and leaves the rest in order", () => {
    const base = [1, 2, 3]
    expect(unpin(base, 2)).toEqual([1, 3])
    expect(unpin(base, 9)).toEqual([1, 2, 3])
    expect(base).toEqual([1, 2, 3])
  })

  it("B-78: replace swaps in place; a wrong target or a duplicate changes nothing", () => {
    const base = [1, 2, 3]
    expect(replace(base, 2, 4)).toEqual([1, 4, 3])
    expect(replace(base, 9, 4)).toEqual([1, 2, 3])
    expect(replace(base, 2, 3)).toEqual([1, 2, 3])
    expect(base).toEqual([1, 2, 3])
  })

  it("keepKnown filters without reordering", () => {
    expect(keepKnown([3, 1, 2], new Set([2, 3]))).toEqual([3, 2])
  })
})
