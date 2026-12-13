import { describe, expect, it } from "vitest"
import { qrModules } from "./qr"

const FINDER = [
  [1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1],
]

function corner(m: boolean[][], r0: number, c0: number): number[][] {
  return FINDER.map((_, i) => FINDER[i].map((__, j) => (m[r0 + i][c0 + j] ? 1 : 0)))
}

describe("qrModules", () => {
  const id = "TRS-7741-K"
  const m = qrModules(id)

  it("is square, with side 21 + 4k", () => {
    expect(m.length).toBeGreaterThanOrEqual(21)
    expect(m.every((row) => row.length === m.length)).toBe(true)
    expect((m.length - 21) % 4).toBe(0)
  })

  it("carries the three finder patterns", () => {
    const n = m.length
    expect(corner(m, 0, 0)).toEqual(FINDER)
    expect(corner(m, 0, n - 7)).toEqual(FINDER)
    expect(corner(m, n - 7, 0)).toEqual(FINDER)
  })

  it("is deterministic for the same text", () => {
    expect(qrModules(id)).toEqual(m)
  })

  it("differs between ids", () => {
    expect(qrModules("TRS-0001-A")).not.toEqual(qrModules("TRS-0002-B"))
  })

  it("grows with a longer payload", () => {
    const long = qrModules(`https://example.test/smartrotom/pasaporte/${"0123456789abcdef".repeat(4)}`)
    expect(long.length).toBeGreaterThan(m.length)
  })
})
