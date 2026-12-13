import { describe, expect, it } from "vitest"
import { layoutFor, modeFor, phonePageWidth } from "./layout"

describe("layoutFor", () => {
  it("1440x810 is wide and scales up to fit", () => {
    const l = layoutFor(1440, 810)
    expect(l.mode).toBe("wide")
    expect(l.geo.pw).toBe(620)
    expect(l.scrolls).toBe(false)
    expect(l.scale).toBeGreaterThan(1)
    expect(l.scale).toBeLessThanOrEqual(1.5)
  })

  it("1024x768 is narrow", () => {
    const l = layoutFor(1024, 768)
    expect(l.mode).toBe("narrow")
    expect(l.pageWidth).toBe(456)
    expect(l.scrolls).toBe(false)
  })

  it("the visitor bar can push a window down from narrow to compact", () => {
    expect(layoutFor(1024, 720).mode).toBe("narrow")
    expect(layoutFor(1024, 720, { visitorBar: 36 }).mode).toBe("compact")
  })

  it("854x432 (the in-game stage) is compact and does not scroll", () => {
    const l = layoutFor(854, 432)
    expect(l.mode).toBe("compact")
    expect(l.scrolls).toBe(false)
    expect(l.scale).toBeGreaterThanOrEqual(0.95)
  })

  it("854x480 is compact and does not scroll", () => {
    const l = layoutFor(854, 480)
    expect(l.mode).toBe("compact")
    expect(l.scrolls).toBe(false)
  })

  it("390x844 is a phone with the full 362 page", () => {
    const l = layoutFor(390, 844)
    expect(l.mode).toBe("phone")
    expect(l.pageWidth).toBe(362)
    expect(l.geo.tab).toBe(0)
    expect(l.hideLadder).toBe(false)
  })

  it("a 340 px phone shrinks the page to 296 and drops the class ladder", () => {
    const l = layoutFor(340, 700)
    expect(l.mode).toBe("phone")
    expect(l.pageWidth).toBe(296)
    expect(l.hideLadder).toBe(true)
  })

  it("steps the phone page width at 344 / 360 / 386", () => {
    expect(phonePageWidth(343)).toBe(296)
    expect(phonePageWidth(344)).toBe(320)
    expect(phonePageWidth(359)).toBe(320)
    expect(phonePageWidth(360)).toBe(336)
    expect(phonePageWidth(385)).toBe(336)
    expect(phonePageWidth(386)).toBe(362)
  })

  it("720x405 landscape falls to phone, unscaled, and the stage scrolls", () => {
    const l = layoutFor(720, 405)
    expect(l.mode).toBe("phone")
    expect(l.scrolls).toBe(true)
    expect(l.scale).toBeLessThanOrEqual(1)
  })

  it("before the first measure the book assumes wide at scale 1", () => {
    const l = layoutFor(0, 0)
    expect(l.mode).toBe("wide")
    expect(l.scale).toBe(1)
    expect(l.scrolls).toBe(false)
    expect(modeFor(0, 500)).toBe("wide")
  })
})
