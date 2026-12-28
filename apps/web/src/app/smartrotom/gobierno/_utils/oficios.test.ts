import { describe, expect, it } from "vitest"
import { isSameDay, oficioState, STALE_AFTER_MS } from "./oficios"

const NOW = new Date("2026-12-26T14:32:00").getTime()
const ago = (ms: number) => new Date(NOW - ms).toISOString()

describe("oficioState", () => {
  it("puts a waiting change first, whatever the last comparison says", () => {
    expect(oficioState({ pending: 1, checkedAt: ago(0) }, NOW)).toBe("waiting")
    expect(oficioState({ pending: 1, checkedAt: null }, NOW)).toBe("waiting")
  })

  it("says both lists match only while the server keeps comparing", () => {
    expect(oficioState({ pending: 0, checkedAt: ago(60_000) }, NOW)).toBe("same")
    expect(oficioState({ pending: 0, checkedAt: ago(STALE_AFTER_MS + 1) }, NOW)).toBe("stale")
    expect(oficioState({ pending: 0, checkedAt: null }, NOW)).toBe("never")
  })
})

describe("isSameDay", () => {
  it("tells today from yesterday", () => {
    expect(isSameDay(ago(60_000), NOW)).toBe(true)
    expect(isSameDay(ago(24 * 60 * 60 * 1000), NOW)).toBe(false)
  })
})
