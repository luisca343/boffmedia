import { afterEach, describe, expect, it, vi } from "vitest"
import { passportUrl, qrModules } from "./qr"

const mockEnv = vi.hoisted(() => ({ NEXT_PUBLIC_URL: "" }))
vi.mock("@/config/env.public", () => ({ env: mockEnv }))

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

describe("passportUrl", () => {
  const uuid = "67d9b543-5ac9-41e1-a8a5-20d7689e24a4"

  afterEach(() => {
    mockEnv.NEXT_PUBLIC_URL = ""
    vi.unstubAllGlobals()
  })

  it("is the absolute visitor link on the configured site address", () => {
    mockEnv.NEXT_PUBLIC_URL = "https://boffmedia.example"
    expect(passportUrl(uuid)).toBe(`https://boffmedia.example/smartrotom/pasaporte/${uuid}`)
  })

  it("drops a trailing slash on the site address", () => {
    mockEnv.NEXT_PUBLIC_URL = "https://boffmedia.example//"
    expect(passportUrl(uuid)).toBe(`https://boffmedia.example/smartrotom/pasaporte/${uuid}`)
  })

  it("falls back to the page origin when no address is configured", () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:3000" } })
    expect(passportUrl(uuid)).toBe(`http://localhost:3000/smartrotom/pasaporte/${uuid}`)
  })

  it("encodes into a QR a phone can read (a longer payload than the bare id)", () => {
    mockEnv.NEXT_PUBLIC_URL = "https://boffmedia.example"
    expect(qrModules(passportUrl(uuid)).length).toBeGreaterThan(qrModules("TRS-7741-K").length)
  })
})
