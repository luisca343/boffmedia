import { describe, it, expect } from "vitest"
import { fineStatus, isAppealOpen, withFineStatus } from "./appeal"

describe("appeal", () => {
  it("treats pending and reviewing appeals as open, decided ones as final", () => {
    expect(isAppealOpen("pending")).toBe(true)
    expect(isAppealOpen("reviewing")).toBe(true)
    expect(isAppealOpen("upheld")).toBe(false)
    expect(isAppealOpen("overturned")).toBe(false)
    expect(isAppealOpen(null)).toBe(false)
    expect(isAppealOpen(undefined)).toBe(false)
  })

  it("derives «appealed» only for an unpaid fine with an open appeal", () => {
    expect(fineStatus("pending", "pending")).toBe("appealed")
    expect(fineStatus("pending", "reviewing")).toBe("appealed")
    expect(fineStatus("pending", "upheld")).toBe("pending")
    expect(fineStatus("pending", null)).toBe("pending")
    expect(fineStatus("paid", "pending")).toBe("paid")
    expect(fineStatus("cancelled", "pending")).toBe("cancelled")
  })

  it("returns the same object when nothing changes", () => {
    const fine = { id: 1, status: "pending" }
    expect(withFineStatus(fine, null)).toBe(fine)
    expect(withFineStatus(fine, "pending")).toEqual({ id: 1, status: "appealed" })
  })
})
