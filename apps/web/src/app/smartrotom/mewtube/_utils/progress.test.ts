import { describe, expect, it } from "vitest"
import { clampPosition, formatClock, resumeFrom, shouldSave, watchedKind, watchedPercent } from "./progress"

describe("shouldSave", () => {
  it("always allows the first write", () => {
    expect(shouldSave(null, 1000, "tick")).toBe(true)
  })

  it("holds ticks and seeks to the 15 s floor", () => {
    expect(shouldSave(0, 14_999, "tick")).toBe(false)
    expect(shouldSave(0, 15_000, "tick")).toBe(true)
    expect(shouldSave(0, 5_000, "seek")).toBe(false)
    expect(shouldSave(0, 15_000, "seek")).toBe(true)
  })

  it("lets pause, hidden and unload save early but not twice in one second", () => {
    for (const reason of ["pause", "hidden", "unload"] as const) {
      expect(shouldSave(0, 3_000, reason)).toBe(true)
      expect(shouldSave(0, 500, reason)).toBe(false)
    }
  })
})

describe("resumeFrom", () => {
  it("resumes inside 5 to 95 percent", () => {
    expect(resumeFrom({ positionSec: 300, durationSec: 600 })).toBe(300)
    expect(resumeFrom({ positionSec: 30, durationSec: 600 })).toBe(30)
    expect(resumeFrom({ positionSec: 570, durationSec: 600 })).toBe(570)
  })

  it("starts over before 5 percent, after 95 percent, or with no usable data", () => {
    expect(resumeFrom({ positionSec: 29, durationSec: 600 })).toBeNull()
    expect(resumeFrom({ positionSec: 571, durationSec: 600 })).toBeNull()
    expect(resumeFrom({ positionSec: null, durationSec: 600 })).toBeNull()
    expect(resumeFrom({ positionSec: 100, durationSec: null })).toBeNull()
    expect(resumeFrom(null)).toBeNull()
  })

  it("falls back to the player's duration when none was stored", () => {
    expect(resumeFrom({ positionSec: 100, durationSec: null }, 400)).toBe(100)
  })
})

describe("clampPosition", () => {
  it("keeps whole seconds inside the video", () => {
    expect(clampPosition(12.9, 100)).toBe(12)
    expect(clampPosition(140, 100)).toBe(100)
    expect(clampPosition(-3, 100)).toBe(0)
    expect(clampPosition(Number.NaN, 100)).toBe(0)
    expect(clampPosition(50, 0)).toBe(50)
  })
})

describe("watchedPercent and formatClock", () => {
  it("rounds to a whole percent and hides what it cannot know", () => {
    expect(watchedPercent({ positionSec: 150, durationSec: 600 })).toBe(25)
    expect(watchedPercent({ positionSec: 0, durationSec: 600 })).toBeNull()
    expect(watchedPercent({ positionSec: 5, durationSec: null })).toBeNull()
  })

  it("formats m:ss and h:mm:ss", () => {
    expect(formatClock(75)).toBe("1:15")
    expect(formatClock(3725)).toBe("1:02:05")
    expect(formatClock(-1)).toBe("0:00")
  })
})

describe("watchedKind", () => {
  it("reads 5 to 95 % as partial, past 95 as full and the rest as none", () => {
    expect(watchedKind(null)).toBe("none")
    expect(watchedKind(4)).toBe("none")
    expect(watchedKind(5)).toBe("partial")
    expect(watchedKind(95)).toBe("partial")
    expect(watchedKind(96)).toBe("full")
  })
})
