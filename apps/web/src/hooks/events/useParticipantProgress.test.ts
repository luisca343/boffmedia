import { describe, it, expect } from "vitest"
import { normalizeProgress } from "./useParticipantProgress"

describe("normalizeProgress", () => {
  it("reads the nested repository shape", () => {
    const m = normalizeProgress([
      { participantId: 7, achievementId: 3, currentProgress: 2, isCompleted: false, completedAt: null, achievement: { id: 3, maxProgress: 5 } },
    ])
    expect(m.get(3)).toEqual({ achievementId: 3, current: 2, max: 5, completed: false, completedAt: null })
  })

  it("reads the flat documented shape", () => {
    const m = normalizeProgress([{ id: 9, currentProgress: 1, isCompleted: true, completedAt: "2026-01-01T00:00:00Z", maxProgress: 1 }])
    expect(m.get(9)?.completed).toBe(true)
    expect(m.get(9)?.max).toBe(1)
  })

  it("ignores junk and non-arrays, and never reports a negative count", () => {
    expect(normalizeProgress(null).size).toBe(0)
    const m = normalizeProgress([{ currentProgress: 3 }, { achievementId: 1, currentProgress: -4, maxProgress: 0 }])
    expect(m.size).toBe(1)
    expect(m.get(1)).toMatchObject({ current: 0, max: null })
  })
})
